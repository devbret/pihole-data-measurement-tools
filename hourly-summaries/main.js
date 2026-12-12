import { renderBreakdowns } from "./js/breakdowns.js";
import { PRESETS, VIEWS } from "./js/config.js";
import { hoursInRange, loadData } from "./js/data.js";
import { renderDetails } from "./js/details.js";
import { duration, shortHour } from "./js/format.js";
import { renderProfile } from "./js/profile.js";
import { RANKINGS, renderRankings } from "./js/rankings.js";
import { renderStats, renderSubtitle } from "./js/stats.js";
import { initTheme } from "./js/theme.js";
import { createTimeline } from "./js/timeline.js";
import { createTooltip } from "./js/tooltip.js";

const state = {
  view: "volume",
  preset: "7d",
  range: null,
  log: false,
  hidden: new Set(),
  pinned: null,
  rank: "busiest",
};

const $ = (id) => document.getElementById(id);
const els = {
  subtitle: $("subtitle"),
  stats: $("stats"),
  viewSelect: $("view-select"),
  rangeButtons: $("range-buttons"),
  scaleControl: $("scale-control"),
  scaleButtons: $("scale-buttons"),
  chartTitle: $("chart-title"),
  chartDesc: $("chart-desc"),
  legend: $("legend"),
  focus: $("focus"),
  context: $("context"),
  rangeLabel: $("range-label"),
  details: $("details"),
  profile: $("profile"),
  rankButtons: $("rank-buttons"),
  rankings: $("rankings"),
  breakdowns: $("breakdowns"),
  themeToggle: $("theme-toggle"),
};

const tooltip = createTooltip($("tooltip"));
let data = null;

const timeline = createTimeline(els.focus, els.context, {
  onHover: (html, point) => tooltip.show(html, point),
  onLeave: () => tooltip.hide(),
  onPin: (hour) => pin(hour),
  onBrush(range) {
    state.preset = range ? null : "all";
    state.range = range || presetRange("all");
    syncSegmented();
    updateRange();
  },
});

function presetRange(key) {
  const preset = PRESETS.find((p) => p.key === key);
  const end = data.last;
  return [Math.max(data.first, end - (preset.hours - 1) * 3600), end];
}

function pin(hour) {
  state.pinned = hour && (!state.pinned || state.pinned.t !== hour.t) ? hour : null;
  renderFocus();
  showDetails();
  showRankings();
}

function syncSegmented() {
  els.rangeButtons
    .querySelectorAll("button")
    .forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.value === state.preset)));
  els.scaleButtons
    .querySelectorAll("button")
    .forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.value === "log") === state.log)));
  els.rankButtons
    .querySelectorAll("button")
    .forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.value === state.rank)));
}

function renderLegend() {
  const view = VIEWS[state.view];
  if (view.series.length < 2) {
    els.legend.innerHTML = "";
    return;
  }
  els.legend.innerHTML = view.series
    .map(
      (s) => `<button type="button" class="legend-item" data-key="${s.key}" aria-pressed="${!state.hidden.has(s.key)}"><span class="swatch" style="background:${s.color}"></span>${s.label}</button>`,
    )
    .join("");
  els.legend.querySelectorAll("button").forEach((b) =>
    b.addEventListener("click", () => {
      const key = b.dataset.key;
      const visible = view.series.filter((s) => !state.hidden.has(s.key));
      if (state.hidden.has(key)) state.hidden.delete(key);
      else if (visible.length > 1) state.hidden.add(key);
      renderLegend();
      renderFocus();
    }),
  );
}

function renderFocus() {
  timeline.renderFocus({ view: VIEWS[state.view], hidden: state.hidden, log: state.log, range: state.range, pinned: state.pinned });
}

function showDetails() {
  const inRange = hoursInRange(data.hours, state.range);
  const hour = state.pinned || d3.greatest(inRange.filter((h) => !h.missing), (h) => h.queries);
  renderDetails(els.details, hour, {
    typical: data.typical,
    isPinned: Boolean(state.pinned),
    onClear: () => pin(null),
  });
}

function showRankings() {
  renderRankings(els.rankings, hoursInRange(data.hours, state.range), state.rank, {
    pinned: state.pinned,
    onPick: (hour) => {
      pin(hour);
      if (hour.t < state.range[0] || hour.t > state.range[1]) return;
      els.details.scrollIntoView({ behavior: "smooth", block: "nearest" });
    },
  });
}

function updateView() {
  const view = VIEWS[state.view];
  els.chartTitle.textContent = view.label;
  els.chartDesc.textContent = view.description;
  els.scaleControl.hidden = !view.logable;
  renderLegend();
  renderFocus();
}

function updateRange() {
  const inRange = hoursInRange(data.hours, state.range);
  const [a, b] = state.range.map((t) => new Date(t * 1000));
  els.rangeLabel.textContent = `${shortHour(a)} – ${shortHour(b)} · ${duration(inRange.length)}`;
  renderStats(els.stats, inRange);
  renderFocus();
  renderProfile(els.profile, inRange, tooltip);
  showDetails();
  showRankings();
}

function renderAll() {
  if (!data) return;
  tooltip.hide();
  timeline.renderContext(data.hours, state.range);
  updateView();
  updateRange();
}

function initControls() {
  els.viewSelect.innerHTML = Object.entries(VIEWS)
    .map(([key, v]) => `<option value="${key}">${v.label}</option>`)
    .join("");
  els.viewSelect.value = state.view;
  els.viewSelect.addEventListener("change", () => {
    state.view = els.viewSelect.value;
    updateView();
  });

  els.rangeButtons.innerHTML = PRESETS.map((p) => `<button type="button" data-value="${p.key}">${p.label}</button>`).join("");
  els.rangeButtons.querySelectorAll("button").forEach((b) =>
    b.addEventListener("click", () => {
      state.preset = b.dataset.value;
      state.range = presetRange(state.preset);
      timeline.setBrush(state.range);
      syncSegmented();
      updateRange();
    }),
  );

  els.scaleButtons.querySelectorAll("button").forEach((b) =>
    b.addEventListener("click", () => {
      state.log = b.dataset.value === "log";
      syncSegmented();
      renderFocus();
    }),
  );

  els.rankButtons.innerHTML = Object.entries(RANKINGS)
    .map(([key, r]) => `<button type="button" data-value="${key}">${r.label}</button>`)
    .join("");
  els.rankButtons.querySelectorAll("button").forEach((b) =>
    b.addEventListener("click", () => {
      state.rank = b.dataset.value;
      syncSegmented();
      showRankings();
    }),
  );

  syncSegmented();
}

let lastWidth = 0;
let frame = 0;
new ResizeObserver(([entry]) => {
  const width = Math.round(entry.contentRect.width);
  if (width === lastWidth) return;
  lastWidth = width;
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(renderAll);
}).observe(els.focus);

let lastProfileSize = "";
new ResizeObserver(([entry]) => {
  const size = `${Math.round(entry.contentRect.width)}x${Math.round(entry.contentRect.height)}`;
  if (size === lastProfileSize || !data || !state.range) return;
  lastProfileSize = size;
  requestAnimationFrame(() => renderProfile(els.profile, hoursInRange(data.hours, state.range), tooltip));
}).observe(els.profile);

initTheme(els.themeToggle, renderAll);
initControls();

loadData()
  .then((loaded) => {
    data = loaded;
    state.range = presetRange(state.preset);
    renderSubtitle(els.subtitle, data);
    renderBreakdowns(els.breakdowns, data.meta);
    renderAll();
  })
  .catch((error) => {
    els.focus.innerHTML = `<div class="error">Could not load <code>hourly_metrics.json</code>. Run <code>python3 app.py</code> first, then serve this folder over HTTP.<br><span class="muted">${error.message}</span></div>`;
  });
