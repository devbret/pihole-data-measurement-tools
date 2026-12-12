import { JSON_FILE, METRICS, OTHER_ID } from "./js/config.js";
import { buildModel, loadReport, overallDaily, seriesColor, smooth, sumDaily, summarizeRange } from "./js/data.js";
import { escapeHtml, formatCompact, formatDateTime, formatShortDate, plural } from "./js/format.js";
import { renderHeatLegend, renderHeatmap } from "./js/heatmap.js";
import { SORTERS, renderDetails, renderTable, renderTiles } from "./js/panels.js";
import { renderOverview, renderTimeSeries } from "./js/timeseries.js";
import { bindTips, hideTooltip } from "./js/tooltip.js";

const el = {
  source: document.getElementById("source-note"),
  tiles: document.getElementById("tiles"),
  metric: document.getElementById("metric"),
  view: document.getElementById("view"),
  scale: document.getElementById("scale"),
  smooth: document.getElementById("smooth"),
  presets: document.getElementById("range-presets"),
  rangeLabel: document.getElementById("range-label"),
  search: document.getElementById("search"),
  chartTitle: document.getElementById("chart-title"),
  chartNote: document.getElementById("chart-note"),
  legend: document.getElementById("legend"),
  timeseries: document.getElementById("timeseries"),
  overview: document.getElementById("overview"),
  details: document.getElementById("details"),
  heatmap: document.getElementById("heatmap"),
  heatNote: document.getElementById("heat-note"),
  heatLegend: document.getElementById("heat-legend"),
  tableBody: document.getElementById("table-body"),
  tableStatus: document.getElementById("table-status"),
  tableHead: document.querySelector(".client-table thead"),
};

const state = {
  metric: "count",
  view: "lines",
  scale: "linear",
  smooth: 1,
  range: [0, 0],
  hidden: new Set(),
  selected: null,
  hover: null,
  query: "",
  sort: { key: "total", desc: true },
};

let model = null;
let summary = null;

const metric = () => ({ key: state.metric, ...METRICS[state.metric] });
const effectiveView = () => (metric().stackable ? state.view : "lines");
const selectedClient = () => (state.selected ? model.byClient.get(state.selected) : null);

function groupIdOf(client) {
  return client.colorKey === "other" ? OTHER_ID : client.client;
}

function highlightId() {
  if (state.hover) return state.hover;
  const client = selectedClient();
  return client ? groupIdOf(client) : null;
}

function visibleSeries() {
  return model.groups
    .filter((g) => !state.hidden.has(g.id))
    .map((g) => ({ ...g, values: smooth(sumDaily(g.members, state.metric), state.smooth) }));
}

function focusSeries() {
  const client = selectedClient();
  if (!client || client.colorKey !== "other" || effectiveView() !== "lines") return null;
  return { id: client.client, label: client.client, values: smooth(client.daily[state.metric], state.smooth) };
}

function rangeTotal(members) {
  const [i0, i1] = state.range;
  const values = sumDaily(members, state.metric).slice(i0, i1 + 1);
  return metric().stackable ? d3.sum(values) : d3.mean(values);
}

function matchesQuery(client) {
  return !state.query || client.client.toLowerCase().includes(state.query.toLowerCase());
}

function setActive(group, value) {
  group.querySelectorAll("button").forEach((b) => b.classList.toggle("is-active", b.dataset.value === String(value)));
}

function updateControls() {
  setActive(el.metric, state.metric);
  setActive(el.view, effectiveView());
  setActive(el.scale, state.scale);
  const stackable = metric().stackable;
  el.view.querySelectorAll("button").forEach((b) => {
    b.disabled = !stackable && b.dataset.value !== "lines";
    b.title = b.disabled ? "Unique domains cannot be added across clients" : "";
  });
  el.scale.querySelectorAll("button").forEach((b) => {
    b.disabled = effectiveView() !== "lines";
    b.title = b.disabled ? "The log scale applies to the lines view" : "";
  });
  el.smooth.value = String(state.smooth);

  const [i0, i1] = state.range;
  const n = model.dates.length;
  const days = i1 - i0 + 1;
  el.rangeLabel.textContent = `${formatShortDate(model.dates[i0])} – ${formatShortDate(model.dates[i1])} · ${plural(days, "day")}`;
  el.presets.querySelectorAll("button").forEach((b) => {
    const want = b.dataset.days === "all" ? n : Number(b.dataset.days);
    b.disabled = b.dataset.days !== "all" && want >= n;
    b.classList.toggle("is-active", i1 === n - 1 && days === Math.min(want, n));
  });
}

function renderLegend() {
  const highlight = highlightId();
  const items = model.groups.map((g) => {
    const hidden = state.hidden.has(g.id);
    return `<button type="button" class="legend-item${hidden ? " is-hidden" : ""}${highlight === g.id ? " is-active" : ""}" data-group="${escapeHtml(g.id)}" aria-pressed="${!hidden}" title="Click to show or hide · Shift-click to show only this series">
      <span class="swatch" style="background:${seriesColor(g.colorKey)}"></span>${escapeHtml(g.label)}<span class="legend-value">${formatCompact(rangeTotal(g.members))}${metric().stackable ? "" : "/day"}</span>
    </button>`;
  });
  const focus = focusSeries();
  if (focus) {
    items.push(`<button type="button" class="legend-item is-focus is-active" data-focus="1" title="Selected client from the Other group · click to clear">
      <span class="swatch"></span>${escapeHtml(focus.label)}<span class="legend-value">${formatCompact(rangeTotal([selectedClient()]))}${metric().stackable ? "" : "/day"}</span>
    </button>`);
  }
  if (state.hidden.size) items.push(`<button type="button" class="legend-reset" data-reset="1">Show all</button>`);
  el.legend.innerHTML = items.join("");
}

function renderChart() {
  const m = metric();
  const view = effectiveView();
  const parts = [`Daily ${m.noun}`];
  if (view === "stacked") parts.push("stacked");
  if (view === "share") parts.push("share of each day's total");
  if (view === "lines" && state.scale === "log") parts.push("symmetric log scale");
  if (state.smooth > 1) parts.push(`${state.smooth}-day trailing average`);
  parts.push("click a line or area to select its client");
  el.chartTitle.textContent = `${m.label} per client`;
  el.chartNote.textContent = parts.join(" · ");

  renderTimeSeries(el.timeseries, {
    dates: model.dates,
    range: state.range,
    series: visibleSeries(),
    view,
    scale: state.scale,
    highlight: highlightId(),
    focus: focusSeries(),
    metric: m,
    fractional: state.smooth > 1,
    onSelect: (group) => {
      if (group.members.length === 1) select(group.members[0].client);
    },
  });
}

function renderOverviewStrip() {
  renderOverview(el.overview, {
    dates: model.dates,
    values: overallDaily(model, "count"),
    range: state.range,
    onBrush: setRange,
  });
}

function renderHeat() {
  const m = metric();
  const clients = model.clients.filter(matchesQuery);
  const max = renderHeatmap(el.heatmap, {
    clients,
    dates: model.dates,
    range: state.range,
    metric: m,
    selected: state.selected,
    onSelect: toggleSelect,
  });
  renderHeatLegend(el.heatLegend, max, m.noun);
  const right = m.stackable ? "range totals" : "daily averages";
  el.heatNote.textContent = `Daily ${m.noun} per client, darker is more (log color scale). Right-hand numbers are ${right}. Click a row to select it.`;
}

function renderClientTable() {
  const rows = summary.stats.filter((s) => matchesQuery(s.client));
  const key = SORTERS[state.sort.key];
  rows.sort((a, b) => {
    const va = key(a);
    const vb = key(b);
    const cmp = typeof va === "string" ? va.localeCompare(vb) : va - vb;
    return (state.sort.desc ? -cmp : cmp) || a.client.rank - b.client.rank;
  });
  renderTable(el.tableBody, rows, {
    selected: state.selected,
    maxShare: d3.max(summary.stats, (s) => s.share),
  });
  el.tableStatus.textContent =
    rows.length === summary.stats.length
      ? `${plural(rows.length, "client")} · figures cover the selected range except unique domains`
      : `${rows.length} of ${plural(summary.stats.length, "client")} match “${state.query}”`;
  el.tableHead.querySelectorAll("th").forEach((th) => {
    const active = th.dataset.sort === state.sort.key;
    th.classList.toggle("is-sorted", active);
    th.classList.toggle("is-desc", active && state.sort.desc);
  });
}

function renderSide() {
  const client = selectedClient();
  renderDetails(el.details, {
    client,
    stats: client ? summary.byClient.get(client.client) : null,
    summary,
    overall: model.overall,
    clientCount: model.clients.length,
  });
}

function renderAll() {
  summary = summarizeRange(model, state.range);
  updateControls();
  renderTiles(el.tiles, summary, model.overall);
  renderLegend();
  renderChart();
  renderOverviewStrip();
  renderSide();
  renderHeat();
  renderClientTable();
}

function select(client) {
  state.selected = client && model.byClient.has(client) ? client : null;
  state.hover = null;
  const c = selectedClient();
  if (c) state.hidden.delete(groupIdOf(c));
  hideTooltip();
  renderLegend();
  renderChart();
  renderSide();
  renderHeat();
  renderClientTable();
}

function toggleSelect(client) {
  select(state.selected === client ? null : client);
}

function setRange(range) {
  state.range = range;
  renderAll();
}

function presetRange(days) {
  const n = model.dates.length;
  if (days === "all") return [0, n - 1];
  return [Math.max(0, n - Number(days)), n - 1];
}

function bindSegmented(group, apply) {
  group.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-value]");
    if (!button || button.disabled) return;
    apply(button.dataset.value);
    renderAll();
  });
}

function bindControls() {
  bindSegmented(el.metric, (v) => (state.metric = v));
  bindSegmented(el.view, (v) => (state.view = v));
  bindSegmented(el.scale, (v) => (state.scale = v));
  el.smooth.addEventListener("change", () => {
    state.smooth = Number(el.smooth.value);
    renderAll();
  });
  el.presets.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-days]");
    if (button && !button.disabled) setRange(presetRange(button.dataset.days));
  });
  el.search.addEventListener("input", () => {
    state.query = el.search.value.trim();
    renderHeat();
    renderClientTable();
  });
  el.search.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    const first = model.clients.find(matchesQuery);
    if (first) select(first.client);
  });

  el.legend.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.reset) state.hidden.clear();
    else if (button.dataset.focus) return select(null);
    else {
      const id = button.dataset.group;
      if (event.shiftKey) {
        state.hidden = new Set(model.groups.map((g) => g.id).filter((g) => g !== id));
      } else if (state.hidden.has(id)) state.hidden.delete(id);
      else state.hidden.add(id);
    }
    renderLegend();
    renderChart();
  });
  el.legend.addEventListener("mouseover", (event) => {
    const button = event.target.closest("button[data-group]");
    const id = button && !state.hidden.has(button.dataset.group) ? button.dataset.group : null;
    if (id === state.hover) return;
    state.hover = id;
    renderChart();
  });
  el.legend.addEventListener("mouseleave", () => {
    if (!state.hover) return;
    state.hover = null;
    renderChart();
  });

  el.details.addEventListener("click", (event) => {
    if (event.target.closest("[data-action='clear']")) select(null);
  });
  el.tableBody.addEventListener("click", (event) => {
    const row = event.target.closest("tr[data-client]");
    if (row) toggleSelect(row.dataset.client);
  });
  el.tableHead.addEventListener("click", (event) => {
    const th = event.target.closest("th[data-sort]");
    if (!th) return;
    const key = th.dataset.sort;
    state.sort = state.sort.key === key ? { key, desc: !state.sort.desc } : { key, desc: key !== "client" };
    renderClientTable();
  });

  bindTips(el.details);

  document.addEventListener("keydown", (event) => {
    if (event.target.closest("input, select, textarea") || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "Escape") select(null);
  });

  let resizeTimer = null;
  let lastWidth = el.timeseries.clientWidth;
  new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (el.timeseries.clientWidth === lastWidth) return;
      lastWidth = el.timeseries.clientWidth;
      hideTooltip();
      renderChart();
      renderOverviewStrip();
      renderHeat();
    }, 150);
  }).observe(document.body);

  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", renderAll);
}

function showError(error) {
  el.tiles.innerHTML = `<div class="error"><strong>Could not load ${JSON_FILE}.</strong><br />${escapeHtml(
    error.message
  )}. Run <code>python3 app.py</code> first, then serve this folder with <code>python3 -m http.server</code>.</div>`;
  console.error(error);
}

loadReport(JSON_FILE)
  .then((raw) => {
    model = buildModel(raw);
    state.range = [0, model.dates.length - 1];
    const generated = model.generatedAt ? formatDateTime(new Date(model.generatedAt)) : "unknown";
    el.source.innerHTML = `Source: ${escapeHtml(model.source ?? JSON_FILE)}<br />Generated ${generated}`;
    bindControls();
    renderAll();
  })
  .catch(showError);
