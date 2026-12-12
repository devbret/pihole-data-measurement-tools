import {
  BASES,
  DEFAULT_BASIS,
  DEFAULT_METRIC,
  DEFAULT_MIN_QUERIES,
  DEFAULT_THRESHOLD,
  DEFAULT_WORD_LIMIT,
  JSON_FILE,
  METRICS,
  MIN_QUERY_OPTIONS,
  THRESHOLD_OPTIONS,
  TOP_BAR_COUNT,
} from "./js/config.js";
import { buildEntries, loadReport, summarize } from "./js/data.js";
import { formatCount, formatDuration, formatEdge } from "./js/format.js";
import { renderDaily, renderDistribution, renderHourly, renderScatter, renderTopDomains } from "./js/charts.js";
import { renderDetails, renderTable, renderTiles, renderUpstreams, scrollToSelected } from "./js/panels.js";
import { hideTooltip } from "./js/tooltip.js";
import { createWordCloud } from "./js/word-cloud.js";

const el = {
  source: document.getElementById("source-note"),
  tiles: document.getElementById("tiles"),
  search: document.getElementById("search"),
  basis: document.getElementById("basis"),
  metric: document.getElementById("metric"),
  threshold: document.getElementById("threshold"),
  minQueries: document.getElementById("min-queries"),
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
  tableHead: document.querySelector("#domain-table thead"),
  valueHeader: document.getElementById("value-header"),
  topChart: document.getElementById("top-chart"),
  topNote: document.getElementById("top-note"),
  distributionChart: document.getElementById("distribution-chart"),
  distributionNote: document.getElementById("distribution-note"),
  scatterChart: document.getElementById("scatter-chart"),
  scatterNote: document.getElementById("scatter-note"),
  dailyChart: document.getElementById("daily-chart"),
  hourlyChart: document.getElementById("hourly-chart"),
  upstreams: document.getElementById("upstreams"),
  thresholdNotes: document.querySelectorAll("[data-threshold]"),
};

const state = {
  query: "",
  basis: DEFAULT_BASIS,
  metric: DEFAULT_METRIC,
  threshold: DEFAULT_THRESHOLD,
  minQueries: DEFAULT_MIN_QUERIES,
  limit: DEFAULT_WORD_LIMIT,
  scaleType: "sqrt",
  rotation: "mixed",
  selected: null,
  sort: { key: "rank", desc: false },
};

let raw = null;
let entries = [];
let byDomain = new Map();
let summary = null;

const cloud = createWordCloud(el.cloud, {
  onSelect: (domain) => select(domain),
  onZoom: (k) => {
    el.zoomLevel.textContent = `${Math.round(k * 100)}%`;
  },
  onLayout: ({ placed, requested }) => {
    const missing = requested - placed;
    el.cloudStatus.textContent =
      `Showing ${formatCount(placed)} of ${formatCount(entries.length)} domains · size = ${METRICS[state.metric].label.toLowerCase()}` +
      (missing > 0 ? ` · ${formatCount(missing)} did not fit` : "");
    updateDetails();
  },
});

function cloudEntries() {
  return entries.filter((d) => d.value > 0).slice(0, state.limit);
}

function tableRows() {
  const q = state.query.toLowerCase();
  const rows = q ? entries.filter((d) => d.domain.toLowerCase().includes(q)) : entries.slice();
  const { key, desc } = state.sort;
  const compare =
    key === "domain"
      ? (a, b) => a.domain.localeCompare(b.domain)
      : key === "n"
        ? (a, b) => a.n - b.n || b.rank - a.rank
        : key === "slow"
          ? (a, b) => a.slowShare - b.slowShare || b.rank - a.rank
          : key === "value"
            ? (a, b) => a.value - b.value || b.rank - a.rank
            : (a, b) => a.rank - b.rank;
  return rows.sort((a, b) => (desc ? -compare(a, b) : compare(a, b)));
}

function selectedEntry() {
  return byDomain.get(state.selected) ?? null;
}

function updateCloud() {
  cloud.render(cloudEntries(), {
    scaleType: state.scaleType,
    rotation: state.rotation,
    metric: state.metric,
  });
}

function updateTable() {
  const rows = tableRows();
  el.tableStatus.textContent =
    rows.length === entries.length
      ? `${formatCount(entries.length)} domains`
      : `${formatCount(rows.length)} of ${formatCount(entries.length)} domains`;
  el.valueHeader.textContent = METRICS[state.metric].short;
  renderTable(el.tableBody, rows, {
    selected: state.selected,
    metric: state.metric,
    maxValue: entries[0]?.value ?? 0,
    onSelect: (domain) => select(domain, { focus: true }),
  });
  el.tableHead.querySelectorAll("th").forEach((th) => {
    const active = th.dataset.sort === state.sort.key;
    th.classList.toggle("is-sorted", active);
    th.classList.toggle("is-desc", active && state.sort.desc);
  });
}

function updateDetails() {
  const entry = selectedEntry();
  renderDetails(el.details, entry, {
    summary,
    inCloud: entry ? cloud.has(entry.domain) : false,
    onFocus: () => cloud.focus(state.selected),
    onClear: () => select(null),
  });
}

function updateEntryCharts() {
  const onSelect = (domain) => select(domain, { focus: true });
  renderTopDomains(el.topChart, entries.slice(0, TOP_BAR_COUNT), {
    metric: state.metric,
    selected: state.selected,
    onSelect,
  });
  renderScatter(el.scatterChart, entries, {
    metric: state.metric,
    selected: state.selected,
    reference: ["mean", "median", "p95", "max"].includes(state.metric) ? summary.overall?.[state.metric] : null,
    onSelect,
  });
  renderDistribution(el.distributionChart, {
    overall: summary.overall,
    edges: raw.buckets,
    threshold: state.threshold,
    selectedEntry: selectedEntry(),
    basisLabel: BASES[state.basis].short,
  });
}

function updateTimeCharts() {
  const options = { edges: raw.buckets, threshold: state.threshold };
  renderDaily(el.dailyChart, raw.daily, options);
  renderHourly(el.hourlyChart, raw.hourly, options);
  renderUpstreams(el.upstreams, raw.upstreams, options);
}

function updateNotes() {
  const metric = METRICS[state.metric];
  const basis = BASES[state.basis];
  el.topNote.textContent = `Top ${TOP_BAR_COUNT} by ${metric.label.toLowerCase()} · ${basis.note}`;
  el.scatterNote.textContent = `Each point is a domain: query volume against ${metric.label.toLowerCase()}`;
  const overall = summary.overall;
  el.distributionNote.textContent = overall
    ? `${formatCount(overall.n)} ${basis.short} queries · median ${formatDuration(overall.median)} · p95 ${formatDuration(overall.p95)}`
    : "No reply times recorded";
  el.thresholdNotes.forEach((node) => {
    node.textContent = formatEdge(state.threshold);
  });
}

function select(domain, { focus = false } = {}) {
  state.selected = domain && byDomain.has(domain) ? domain : null;
  cloud.setSelected(state.selected);
  updateDetails();
  updateTable();
  updateEntryCharts();
  scrollToSelected(el.tableBody);
  if (focus && state.selected) cloud.focus(state.selected);
}

function recompute() {
  entries = buildEntries(raw, state);
  byDomain = new Map(entries.map((d) => [d.domain, d]));
  summary = summarize(raw, entries, state);
  if (!byDomain.has(state.selected)) state.selected = null;
  renderTiles(el.tiles, summary);
  updateNotes();
  updateLimitControl();
  updateCloud();
  cloud.setSelected(state.selected);
  updateTable();
  updateDetails();
  updateEntryCharts();
}

function updateLimitControl() {
  const pool = entries.filter((d) => d.value > 0).length;
  el.limit.max = Math.max(10, Math.ceil(Math.min(pool, 600) / 10) * 10);
  el.limit.value = Math.min(state.limit, Number(el.limit.max));
  el.limitValue.textContent = formatCount(Math.min(state.limit, pool));
}

function populateControls() {
  el.basis.innerHTML = Object.entries(BASES)
    .map(([key, b]) => `<option value="${key}">${b.label}</option>`)
    .join("");
  el.metric.innerHTML = Object.entries(METRICS)
    .map(([key, m]) => `<option value="${key}">${m.label}</option>`)
    .join("");
  el.threshold.innerHTML = THRESHOLD_OPTIONS.filter((t) => raw.buckets.includes(t))
    .map((t) => `<option value="${t}">${formatEdge(t)}</option>`)
    .join("");
  el.minQueries.innerHTML = MIN_QUERY_OPTIONS.map((n) => `<option value="${n}">${n === 1 ? "Any" : `${formatCount(n)}+`}</option>`).join("");
  if (!raw.overall.upstream) state.basis = "all";
  el.basis.value = state.basis;
  el.metric.value = state.metric;
  el.threshold.value = String(state.threshold);
  el.minQueries.value = String(state.minQueries);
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
  el.basis.addEventListener("change", () => {
    state.basis = el.basis.value;
    recompute();
  });
  el.metric.addEventListener("change", () => {
    state.metric = el.metric.value;
    recompute();
  });
  el.threshold.addEventListener("change", () => {
    state.threshold = Number(el.threshold.value);
    recompute();
    updateTimeCharts();
  });
  el.minQueries.addEventListener("change", () => {
    state.minQueries = Number(el.minQueries.value);
    recompute();
  });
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
      state.sort.key === key ? { key, desc: !state.sort.desc } : { key, desc: ["n", "slow", "value"].includes(key) };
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
      updateEntryCharts();
      updateTimeCharts();
      if (el.cloud.clientWidth !== lastWidth || el.cloud.clientHeight !== lastHeight) {
        lastWidth = el.cloud.clientWidth;
        lastHeight = el.cloud.clientHeight;
        updateCloud();
      }
    }, 200);
  }).observe(document.body);

  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    updateCloud();
    updateEntryCharts();
  });
}

function showError(error) {
  el.tiles.innerHTML = `<div class="error"><strong>Could not load ${JSON_FILE}.</strong><br />${error.message}. Run <code>python3 app.py</code> first, then serve this folder with <code>python3 -m http.server</code>.</div>`;
  el.cloudStatus.textContent = "No data loaded.";
  console.error(error);
}

loadReport(JSON_FILE)
  .then((report) => {
    raw = report;
    if (raw.domains.length === 0) throw new Error("The JSON file contains no domains");
    el.source.textContent = `Source: ${JSON_FILE} · generated ${raw.generated.replace("T", " ")}`;
    populateControls();
    bindControls();
    recompute();
    updateTimeCharts();
  })
  .catch(showError);
