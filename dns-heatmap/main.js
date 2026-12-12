import { DAYS, DEFAULT_STATE, RAMPS } from "./js/config.js";
import { initControls } from "./js/controls.js";
import { loadData } from "./js/data.js";
import { renderDetails } from "./js/details.js";
import { createHeatmap } from "./js/heatmap.js";
import { renderLegend } from "./js/legend.js";
import { METRICS, metricValue } from "./js/metrics.js";
import { renderStats } from "./js/stats.js";
import { renderDayTable, renderTopDomains } from "./js/tables.js";
import { currentTheme, initTheme } from "./js/theme.js";
import { createTooltip } from "./js/tooltip.js";

const RES_LABELS = { 10: "10-minute", 30: "30-minute", 60: "hourly" };

const SCALES = {
  linear: (i) => d3.scaleSequential(i),
  sqrt: (i) => d3.scaleSequentialSqrt(i),
  log: (i) => d3.scaleSequentialSymlog(i).constant(1),
};

const state = { ...DEFAULT_STATE, pinned: null };
const els = {
  subtitle: document.getElementById("subtitle"),
  stats: document.getElementById("stats"),
  heatmap: document.getElementById("heatmap"),
  legend: document.getElementById("legend"),
  chartTitle: document.getElementById("chart-title"),
  chartDesc: document.getElementById("chart-desc"),
  details: document.getElementById("details"),
  topDomains: document.getElementById("top-domains"),
  dayTable: document.getElementById("day-table"),
  tooltip: document.getElementById("tooltip"),
  themeToggle: document.getElementById("theme-toggle"),
};

const tooltip = createTooltip(els.tooltip);
let data = null;
let view = null;

const heatmap = createHeatmap(els.heatmap, {
  onHover(cell, event) {
    let point;
    if (event) {
      point = { x: event.clientX, y: event.clientY };
    } else {
      const rect = heatmap.anchorRect();
      const g = heatmap.geometry;
      point = { x: rect.left + (cell.slot + 1) * g.cellW, y: rect.top + (cell.di + 1) * g.cellH };
    }
    tooltip.show(cell, view, point);
  },
  onLeave() {
    tooltip.hide();
  },
  onPin(cell) {
    const minute = cell ? cell.slot * view.res : null;
    const same = cell && state.pinned && state.pinned.day === cell.day && Math.floor(state.pinned.minute / view.res) === cell.slot;
    state.pinned = !cell || same ? null : { day: cell.day, minute };
    heatmap.setPinned(state.pinned);
    showDetails();
  },
});

function gridValues(metric, res) {
  const block = data.resolutions[res];
  const cols = 1440 / res;
  return DAYS.flatMap((day) =>
    d3.range(cols).map((slot) => metricValue(metric, block.cells.get(`${day}|${slot}`), data.occ[day])),
  ).filter((v) => v != null);
}

function peakCell() {
  const cols = 1440 / view.res;
  let best = null;
  for (const day of DAYS) {
    for (let slot = 0; slot < cols; slot++) {
      const cell = heatmap.cellFor(day, slot * view.res);
      if (cell.value != null && (!best || cell.value > best.value)) best = cell;
    }
  }
  return best;
}

function showDetails() {
  const cell = state.pinned ? heatmap.cellFor(state.pinned.day, state.pinned.minute) : peakCell();
  renderDetails(els.details, cell, view, {
    isPinned: Boolean(state.pinned),
    onClear: () => {
      state.pinned = null;
      heatmap.setPinned(null);
      showDetails();
    },
  });
}

function update() {
  if (!data) return;
  const metric = METRICS[state.metric];
  const values = gridValues(metric, state.res);
  const max = d3.max(values) || 1;
  const color = SCALES[state.scale](d3.interpolateRgbBasis(RAMPS[currentTheme()])).domain([0, max]);

  view = {
    data,
    metric,
    res: state.res,
    color,
    mean: d3.mean(values) || 0,
  };

  els.chartTitle.textContent = `${metric.label}, ${RES_LABELS[state.res]} slots`;
  els.chartDesc.textContent = metric.description;

  tooltip.hide();
  heatmap.render(view);
  heatmap.setPinned(state.pinned);
  renderLegend(els.legend, color, state.scale, metric);
  showDetails();
}

let lastWidth = 0;
let frame = 0;
new ResizeObserver(([entry]) => {
  const width = Math.round(entry.contentRect.width);
  if (width === lastWidth) return;
  lastWidth = width;
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(update);
}).observe(els.heatmap);

initTheme(els.themeToggle, update);
initControls(state, update);

loadData()
  .then((loaded) => {
    data = loaded;
    const { subtitle } = renderStats(els.stats, data);
    els.subtitle.innerHTML = subtitle;
    renderTopDomains(els.topDomains, data);
    renderDayTable(els.dayTable, data, (day) => heatmap.highlightDay(day));
    update();
  })
  .catch((error) => {
    els.heatmap.innerHTML = `<div class="error">Could not load <code>dns_heatmap_data.json</code>. Run <code>python3 app.py</code> first, then serve this folder over HTTP.<br><span class="muted">${error.message}</span></div>`;
  });
