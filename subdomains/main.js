import { renderDaily, renderHourly, renderIcicle } from "./js/charts.js";
import { makeColor, renderLegend } from "./js/color.js";
import { COLOR_METRICS, DATA_FILE, OUTCOMES, SIZE_METRICS } from "./js/config.js";
import { matchNodes, prepare } from "./js/data.js";
import { renderDetails } from "./js/details.js";
import { escapeHtml, formatCount, formatDate, plural } from "./js/format.js";
import { createTable } from "./js/table.js";
import { renderTiles } from "./js/tiles.js";
import { createTreeView } from "./js/tree.js";

const $ = (id) => document.getElementById(id);

function fillSelect(select, options, value) {
  select.innerHTML = Object.entries(options)
    .map(([key, o]) => `<option value="${key}"${key === value ? " selected" : ""}>${o.label}</option>`)
    .join("");
}

function debounce(fn, wait) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

function showError(message) {
  document.querySelector(".app").innerHTML = `<div class="panel error"><h2>Could not load ${DATA_FILE}</h2><p>${escapeHtml(message)}</p><p>Run <code>python3 app.py</code> in this folder, then serve it with <code>python3 -m http.server</code>.</p></div>`;
}

d3.json(DATA_FILE)
  .then((report) => {
    if (!report || !report.tree) throw new Error("The file uses an older format. Run app.py again to regenerate it.");
    start(prepare(report));
  })
  .catch((error) => showError(error.message));

function start(model) {
  const state = { selectedId: model.root.id, colorKey: "blockedShare", sizeKey: "n", query: "" };
  const { root, report } = model;

  document.title = `Subdomains of ${root.id}`;
  $("domain-name").textContent = root.id;
  $("source-note").innerHTML = `${formatDate(root.first)} – ${formatDate(root.last)}<br />Generated ${escapeHtml(report.generated.replace("T", " "))}`;
  $("outcome-legend").innerHTML = OUTCOMES.map((o) => `<span><i class="key" style="background:${o.color}"></i>${o.label}</span>`).join("");

  renderTiles($("tiles"), model);
  fillSelect($("color-by"), COLOR_METRICS, state.colorKey);
  fillSelect($("size-by"), SIZE_METRICS, state.sizeKey);

  let color = makeColor(state.colorKey, model.nodes);
  const tree = createTreeView($("tree"), model, { onSelect: (node) => select(node.id, { fromTree: true }) });
  const table = createTable({ head: $("table-head"), body: $("table-body"), status: $("table-status") }, model, (id) => select(id));

  function selected() {
    return model.byId.get(state.selectedId);
  }

  function renderSelection() {
    const node = selected();
    renderDetails($("details"), node, model, (id) => select(id));
    $("daily-note").innerHTML = renderDaily($("daily-chart"), model, node);
    $("hourly-note").textContent = renderHourly($("hourly-chart"), node);
    $("icicle-note").textContent = renderIcicle($("icicle"), model, color, state.selectedId, (id) => select(id));
    table.setSelected(node.id);
  }

  function select(id, { fromTree = false } = {}) {
    state.selectedId = id;
    if (!fromTree) tree.select(id);
    renderSelection();
  }

  function applyColor() {
    color = makeColor(state.colorKey, model.nodes);
    renderLegend($("color-legend"), color);
    tree.setColor(color);
  }

  function applySearch() {
    const matches = matchNodes(model.nodes, state.query);
    tree.setMatches(matches);
    table.setMatches(matches);
    tree.render(root);
    $("search-status").textContent = matches ? (matches.size ? `${plural(matches.size, "match", "matches")}` : "No matches") : "";
    if (matches && matches.size) {
      const best = [...matches].map((id) => model.byId.get(id)).sort((a, b) => b.n - a.n)[0];
      state.selectedId = best.id;
      tree.select(best.id);
      renderSelection();
    }
  }

  applyColor();
  tree.setSize(state.sizeKey);
  root.expanded = true;
  if (root.allChildren && root.allChildren.length <= 12) root.allChildren.forEach((c) => (c.expanded = true));
  tree.render(root);
  setTimeout(() => tree.fit(false), 0);
  table.render();
  renderSelection();

  $("color-by").addEventListener("change", (event) => {
    state.colorKey = event.target.value;
    applyColor();
    tree.render(root);
    $("icicle-note").textContent = renderIcicle($("icicle"), model, color, state.selectedId, (id) => select(id));
  });

  $("size-by").addEventListener("change", (event) => {
    state.sizeKey = event.target.value;
    tree.setSize(state.sizeKey);
    tree.render(root);
  });

  $("search").addEventListener(
    "input",
    debounce((event) => {
      state.query = event.target.value;
      applySearch();
    }, 180)
  );

  $("table-filter").addEventListener("change", (event) => table.setFilter(event.target.value));
  $("expand-level").addEventListener("click", () => tree.expandLevel());
  $("expand-all").addEventListener("click", () => tree.expandAll());
  $("collapse-all").addEventListener("click", () => tree.collapseAll());
  $("fit").addEventListener("click", () => tree.fit());

  document.addEventListener("keydown", (event) => {
    const typing = ["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement.tagName);
    if (event.key === "/" && !typing) {
      event.preventDefault();
      $("search").focus();
    } else if (event.key === "Escape" && document.activeElement === $("search")) {
      $("search").value = "";
      state.query = "";
      applySearch();
    } else if (!typing && event.key === "f") {
      tree.fit();
    } else if (!typing && event.key === "Backspace") {
      const node = selected();
      if (node.parent) select(node.parent.id);
    }
  });

  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    applyColor();
    tree.render(root);
    renderSelection();
  });

  let lastWidth = document.querySelector(".charts").clientWidth;
  const onResize = debounce(() => {
    tree.resize();
    const width = document.querySelector(".charts").clientWidth;
    if (width === lastWidth) {
      $("hourly-note").textContent = renderHourly($("hourly-chart"), selected());
      return;
    }
    lastWidth = width;
    renderSelection();
  }, 150);
  new ResizeObserver(onResize).observe(document.querySelector(".charts"));
}
