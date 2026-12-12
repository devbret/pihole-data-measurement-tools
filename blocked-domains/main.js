import { DEFAULT_WORD_LIMIT, JSON_FILE, SUFFIX_SLOTS, TOP_BAR_COUNT } from "./js/config.js";
import { foldSuffixes, loadCounts, suffixGroups, summarize, toEntries } from "./js/data.js";
import { formatCount } from "./js/format.js";
import { renderCumulative, renderSuffixes, renderTopDomains } from "./js/charts.js";
import { renderDetails, renderTable, renderTiles, scrollToSelected } from "./js/panels.js";
import { hideTooltip } from "./js/tooltip.js";
import { createWordCloud } from "./js/word-cloud.js";

const el = {
  source: document.getElementById("source-note"),
  tiles: document.getElementById("tiles"),
  search: document.getElementById("search"),
  suffix: document.getElementById("suffix-filter"),
  limit: document.getElementById("limit"),
  limitValue: document.getElementById("limit-value"),
  scale: document.getElementById("scale"),
  rotation: document.getElementById("rotation"),
  cloud: document.getElementById("cloud"),
  cloudStatus: document.getElementById("cloud-status"),
  zoomIn: document.getElementById("zoom-in"),
  zoomOut: document.getElementById("zoom-out"),
  zoomReset: document.getElementById("zoom-reset"),
  zoomLevel: document.getElementById("zoom-level"),
  details: document.getElementById("details"),
  tableBody: document.getElementById("table-body"),
  tableStatus: document.getElementById("table-status"),
  tableHead: document.querySelector(".domain-table thead"),
  topChart: document.getElementById("top-chart"),
  cumulativeChart: document.getElementById("cumulative-chart"),
  suffixChart: document.getElementById("suffix-chart"),
};

const state = {
  query: "",
  suffix: "all",
  limit: DEFAULT_WORD_LIMIT,
  scaleType: "sqrt",
  rotation: "mixed",
  selected: null,
  sort: { key: "rank", desc: false },
};

let model = null;

const cloud = createWordCloud(el.cloud, {
  onSelect: (domain) => select(domain),
  onZoom: (k) => {
    el.zoomLevel.textContent = `${Math.round(k * 100)}%`;
  },
  onLayout: ({ placed, requested }) => {
    const pool = suffixFiltered().length;
    const missing = requested - placed;
    el.cloudStatus.textContent =
      `Showing ${formatCount(placed)} of ${formatCount(pool)} domains` +
      (missing > 0 ? ` · ${formatCount(missing)} did not fit` : "");
    updateDetails();
  },
});

function suffixFiltered() {
  const { entries } = model;
  if (state.suffix === "all") return entries;
  if (state.suffix === "other") {
    const members = new Set(model.otherSuffixes);
    return entries.filter((d) => members.has(d.suffix));
  }
  return entries.filter((d) => d.suffix === state.suffix);
}

function tableRows() {
  const q = state.query.toLowerCase();
  const rows = suffixFiltered().filter((d) => d.domain.toLowerCase().includes(q));
  const { key, desc } = state.sort;
  const compare =
    key === "domain"
      ? (a, b) => a.domain.localeCompare(b.domain)
      : key === "count"
        ? (a, b) => a.count - b.count || b.rank - a.rank
        : (a, b) => a.rank - b.rank;
  return rows.sort((a, b) => (desc ? -compare(a, b) : compare(a, b)));
}

function updateCloud() {
  cloud.render(suffixFiltered().slice(0, state.limit), {
    scaleType: state.scaleType,
    rotation: state.rotation,
  });
}

function updateTable() {
  const rows = tableRows();
  const pool = suffixFiltered().length;
  el.tableStatus.textContent =
    rows.length === pool ? `${formatCount(pool)} domains` : `${formatCount(rows.length)} of ${formatCount(pool)} domains`;
  renderTable(el.tableBody, rows, {
    selected: state.selected,
    maxShare: model.entries[0].share,
    onSelect: (domain) => select(domain, { focus: true }),
  });
  el.tableHead.querySelectorAll("th").forEach((th, i) => {
    const active = th.dataset.sort === state.sort.key && (state.sort.key !== "count" || i === 2);
    th.classList.toggle("is-sorted", active);
    th.classList.toggle("is-desc", active && state.sort.desc);
  });
}

function updateDetails() {
  const entry = model.byDomain.get(state.selected) ?? null;
  renderDetails(el.details, entry, {
    summary: model.summary,
    suffixGroup: entry ? model.suffixByName.get(entry.suffix) : null,
    inCloud: entry ? cloud.has(entry.domain) : false,
    onFocus: () => cloud.focus(state.selected),
    onClear: () => select(null),
  });
}

function updateCharts() {
  const pool = suffixFiltered();
  renderTopDomains(el.topChart, pool.slice(0, TOP_BAR_COUNT), {
    selected: state.selected,
    onSelect: (domain) => select(domain, { focus: true }),
  });
  renderCumulative(el.cumulativeChart, model.entries, {
    selected: state.selected,
    onSelect: (domain) => select(domain, { focus: true }),
  });
  renderSuffixes(el.suffixChart, model.foldedSuffixes, {
    activeSuffix: state.suffix,
    onSelect: (suffix) => setSuffix(state.suffix === suffix ? "all" : suffix),
  });
}

function select(domain, { focus = false } = {}) {
  state.selected = domain && model.byDomain.has(domain) ? domain : null;
  cloud.setSelected(state.selected);
  updateDetails();
  updateTable();
  updateCharts();
  scrollToSelected(el.tableBody);
  if (focus && state.selected) cloud.focus(state.selected);
}

function setSuffix(value) {
  state.suffix = value;
  el.suffix.value = value;
  updateLimitControl();
  updateCloud();
  updateTable();
  updateCharts();
}

function updateLimitControl() {
  const pool = suffixFiltered().length;
  el.limit.max = Math.max(10, Math.ceil(pool / 10) * 10);
  el.limit.value = Math.min(state.limit, Number(el.limit.max));
  el.limitValue.textContent = formatCount(Math.min(state.limit, pool));
}

function populateSuffixes() {
  const options = [["all", `All suffixes (${model.suffixes.length})`]];
  model.foldedSuffixes.forEach((g) => {
    options.push([g.key === "other" ? "other" : g.suffix, `${g.suffix} · ${formatCount(g.domains)} domains`]);
  });
  el.suffix.innerHTML = options.map(([v, t]) => `<option value="${v}">${t}</option>`).join("");
}

function bindControls() {
  el.search.addEventListener("input", () => {
    state.query = el.search.value.trim();
    cloud.setQuery(state.query);
    updateTable();
  });
  el.search.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    const first = tableRows()[0];
    if (first) select(first.domain, { focus: true });
  });
  el.suffix.addEventListener("change", () => setSuffix(el.suffix.value));
  el.limit.addEventListener("input", () => {
    state.limit = Number(el.limit.value);
    updateLimitControl();
  });
  el.limit.addEventListener("change", updateCloud);
  el.scale.addEventListener("change", () => {
    state.scaleType = el.scale.value;
    updateCloud();
  });
  el.rotation.addEventListener("change", () => {
    state.rotation = el.rotation.value;
    updateCloud();
  });
  el.zoomIn.addEventListener("click", cloud.zoomIn);
  el.zoomOut.addEventListener("click", cloud.zoomOut);
  el.zoomReset.addEventListener("click", cloud.resetZoom);
  el.tableHead.addEventListener("click", (event) => {
    const th = event.target.closest("th[data-sort]");
    if (!th) return;
    const key = th.dataset.sort;
    state.sort =
      state.sort.key === key
        ? { key, desc: !state.sort.desc }
        : { key, desc: key === "count" };
    updateTable();
  });

  document.addEventListener("keydown", (event) => {
    if (event.target.closest("input, select, textarea") || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "+" || event.key === "=") cloud.zoomIn();
    else if (event.key === "-" || event.key === "_") cloud.zoomOut();
    else if (event.key === "0") cloud.resetZoom();
    else if (event.key === "Escape") select(null);
  });

  let lastWidth = el.cloud.clientWidth;
  let lastHeight = el.cloud.clientHeight;
  let resizeTimer = null;
  new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      hideTooltip();
      updateCharts();
      if (el.cloud.clientWidth !== lastWidth || el.cloud.clientHeight !== lastHeight) {
        lastWidth = el.cloud.clientWidth;
        lastHeight = el.cloud.clientHeight;
        updateCloud();
      }
    }, 200);
  }).observe(document.body);

  window
    .matchMedia("(prefers-color-scheme: dark)")
    .addEventListener("change", updateCloud);
}

function buildModel(raw) {
  const { entries, total } = toEntries(raw);
  if (entries.length === 0) throw new Error("The JSON file contains no blocked domains.");
  const suffixes = suffixGroups(entries, total);
  const foldedSuffixes = foldSuffixes(suffixes, total, SUFFIX_SLOTS);
  return {
    entries,
    total,
    summary: summarize(entries, total),
    suffixes,
    foldedSuffixes,
    otherSuffixes: foldedSuffixes.find((g) => g.key === "other")?.members ?? [],
    suffixByName: new Map(suffixes.map((g) => [g.suffix, g])),
    byDomain: new Map(entries.map((d) => [d.domain, d])),
  };
}

function showError(error) {
  el.tiles.innerHTML = `<div class="error"><strong>Could not load ${JSON_FILE}.</strong><br />${error.message}. Run <code>python3 app.py</code> first, then serve this folder with <code>python3 -m http.server</code>.</div>`;
  el.cloudStatus.textContent = "No data loaded.";
}

loadCounts(JSON_FILE)
  .then((raw) => {
    model = buildModel(raw);
    el.source.textContent = `Source: ${JSON_FILE}`;
    renderTiles(el.tiles, model.summary);
    populateSuffixes();
    updateLimitControl();
    bindControls();
    updateCloud();
    updateTable();
    updateDetails();
    updateCharts();
  })
  .catch(showError);
