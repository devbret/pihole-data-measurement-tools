import { AXES, DATA_FILE } from "./js/config.js";
import { renderComposition } from "./js/composition.js";
import { buildSeries, prepareData } from "./js/data.js";
import { renderDetails } from "./js/details.js";
import { formatCount, formatDate } from "./js/format.js";
import { heatMetrics, renderHeatmap } from "./js/heatmap.js";
import { renderLegend } from "./js/legend.js";
import { drawStackedChart, setChartFocus } from "./js/stacked-chart.js";
import { renderStatusTable } from "./js/status-table.js";
import { renderTiles } from "./js/tiles.js";

const $ = (id) => document.getElementById(id);

const state = {
  axis: "hour",
  mode: "average",
  grouping: "status",
  hidden: new Set(),
  selected: null,
  heatMetric: "volume",
  sort: { key: "count", dir: "desc" },
};

let data;

const NOTES = {
  total: "Total queries in each bucket",
  average: "Average queries per day in each bucket",
  share: "Share of the visible statuses in each bucket",
};

function effectiveMode() {
  return state.axis === "day" && state.mode === "average" ? "total" : state.mode;
}

function renderChart() {
  const axis = state.axis;
  const mode = effectiveMode();
  const series = buildSeries(data, state);
  $("chart-note").textContent = `${NOTES[mode]}, by ${AXES[axis].noun}.${mode !== "share" ? " Dashed line: block rate (right axis)." : ""}`;
  $("chart-hint").textContent =
    "Hover a bar for the full breakdown. Click a colored segment to inspect that status. Click a legend chip to hide it.";
  drawStackedChart($("main-chart"), {
    buckets: data.buckets[axis],
    series,
    mode,
    axis,
    onSelect: (key) => {
      if (state.grouping === "status") select(key);
    },
  });
}

const CONTROLS = { "axis-control": "axis", "mode-control": "mode", "grouping-control": "grouping" };

function renderControls() {
  const current = { axis: state.axis, mode: effectiveMode(), grouping: state.grouping };
  for (const [id, key] of Object.entries(CONTROLS)) {
    $(id)
      .querySelectorAll("button")
      .forEach((b) => {
        const active = b.dataset.value === current[key];
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
        b.disabled = key === "mode" && state.axis === "day" && b.dataset.value === "average";
        if (b.disabled) b.title = "Calendar days already show one day per bar";
        else b.removeAttribute("title");
      });
  }
}

function renderLegendBlock() {
  renderLegend($("legend"), data, state, {
    onToggle: toggle,
    onFocus: (key) => setChartFocus($("main-chart"), key),
    onReset: () => {
      state.hidden.clear();
      renderInteractive();
    },
  });
}

function renderHeat() {
  const metrics = heatMetrics(data, state.selected);
  $("heat-metric").innerHTML = Object.entries(metrics)
    .map(([key, m]) => `<option value="${key}"${key === state.heatMetric ? " selected" : ""}>${m.label}</option>`)
    .join("");
  renderHeatmap($("heatmap"), $("heat-legend"), data, state);
}

function renderTable() {
  renderStatusTable($("status-table"), data, state, {
    onSelect: select,
    onToggle: toggle,
    onSort: (key) => {
      state.sort = state.sort.key === key ? { key, dir: state.sort.dir === "asc" ? "desc" : "asc" } : { key, dir: ["label", "group", "code"].includes(key) ? "asc" : "desc" };
      renderTable();
    },
  });
}

function renderMix() {
  renderComposition($("mix-bar"), $("mix-groups"), data, state, { onSelect: select });
}

function renderInteractive() {
  renderControls();
  renderLegendBlock();
  renderChart();
  renderTable();
}

function select(code) {
  state.selected = code;
  renderMix();
  renderTable();
  renderDetails($("details"), data, code);
  renderHeat();
}

function toggle(codes, hide) {
  codes.forEach((c) => (hide ? state.hidden.add(c) : state.hidden.delete(c)));
  renderInteractive();
}

function renderAll() {
  renderInteractive();
  renderMix();
  renderDetails($("details"), data, state.selected);
  renderHeat();
}

function bindControls() {
  for (const [id, key] of Object.entries(CONTROLS)) {
    $(id).addEventListener("click", (e) => {
      const button = e.target.closest("button");
      if (!button || button.disabled) return;
      state[key] = button.dataset.value;
      renderInteractive();
    });
  }
  $("heat-metric").addEventListener("change", (e) => {
    state.heatMetric = e.target.value;
    renderHeat();
  });

  let pending;
  let lastWidth = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth === lastWidth) return;
    lastWidth = window.innerWidth;
    clearTimeout(pending);
    pending = setTimeout(renderAll, 150);
  });
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", renderAll);
}

d3.json(DATA_FILE)
  .then((raw) => {
    if (!raw || !Array.isArray(raw.statuses)) throw new Error("Unexpected data format. Re-run app.py.");
    data = prepareData(raw);
    state.selected = data.statuses[0]?.code ?? null;
    const { source } = data;
    $("source-note").innerHTML = `${formatCount(source.rows)} queries · ${formatCount(source.clients)} clients · ${formatCount(source.domains)} domains<br>${formatDate(source.start)} – ${formatDate(source.end)}`;
    renderTiles($("tiles"), data);
    bindControls();
    renderAll();
  })
  .catch((error) => {
    $("source-note").textContent = "";
    document.querySelector(".app").insertAdjacentHTML(
      "beforeend",
      `<div class="panel error"><h2>Could not load ${DATA_FILE}</h2><p>${error.message}</p><p>Run <code>python app.py</code> in this folder, then serve it with <code>python -m http.server</code>.</p></div>`,
    );
  });
