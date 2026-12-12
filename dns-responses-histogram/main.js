import { renderBreakdown } from "./js/breakdown.js";
import { cdfSeries, cdfTooltip, createCdf } from "./js/cdf.js";
import { DEFAULT_STATE, QUANTILES, SOURCES, SOURCE_BY_KEY, SOURCE_KEYS, quantileColor, seriesColor } from "./js/config.js";
import { initSegmented } from "./js/controls.js";
import { binQuantile, binSum, loadData, peakBin } from "./js/data.js";
import { duration, fmt, formatDay, formatHour, multiple } from "./js/format.js";
import { createHistogram } from "./js/histogram.js";
import { renderLegend } from "./js/legend.js";
import { renderSlowDomains, renderSlowestQueries } from "./js/outliers.js";
import { renderBudget, renderStats } from "./js/stats.js";
import { initTheme } from "./js/theme.js";
import { createTimeline } from "./js/timeline.js";
import { createTooltip, factList, swatchLabel } from "./js/tooltip.js";

const $ = (id) => document.getElementById(id);

const state = {
  ...DEFAULT_STATE,
  visible: new Set(SOURCE_KEYS),
  sort: { key: "total", dir: "desc" },
};

const tooltip = createTooltip($("tooltip"));
let data = null;
let histView = null;

const histogram = createHistogram($("histogram"), {
  onHover: (bin, point) => tooltip.show(histogramTooltip(bin), point),
  onLeave: () => tooltip.hide(),
});

const cdf = createCdf($("cdf"), {
  onHover: (row, point) => tooltip.show(cdfTooltip(row), point),
  onLeave: () => tooltip.hide(),
});

const timeline = createTimeline($("timeline"), {
  onHover: (row, point) => tooltip.show(timelineTooltip(row), point),
  onLeave: () => tooltip.hide(),
});

function histogramRefs(isLog, keys) {
  if (!isLog) return QUANTILES.map((q) => ({ label: q.label, value: data.by_source.forwarded[q.key] }));
  if (keys.length === SOURCE_KEYS.length) return QUANTILES.map((q) => ({ label: q.label, value: data.overall[q.key] }));
  if (keys.length === 1) return QUANTILES.map((q) => ({ label: q.label, value: data.by_source[keys[0]][q.key] }));
  return QUANTILES.map((q) => ({ label: q.label, value: binQuantile(data.bins, keys, Number(q.key.slice(1)) / 100), approx: true }));
}

function histogramDescription(isLog, keys) {
  if (!isLog) {
    const { above, total } = data.linear;
    return `Queries answered by an upstream resolver, in ${data.linear.edges[1] - data.linear.edges[0]} ms bins. ${fmt.int(above)} of them (${fmt.share(above, total)}) took ${data.meta.linear_max_ms} ms or longer and sit beyond the right edge. Dashed lines mark upstream percentiles.`;
  }
  const cachePeak = peakBin(data.bins, "cache");
  const upPeak = peakBin(data.bins, "forwarded");
  const scope = keys.length === SOURCE_KEYS.length ? "all answered queries" : keys.length === 1 ? `${SOURCE_BY_KEY[keys[0]].label.toLowerCase()} queries` : "the visible sources (estimated from bins)";
  const peaks =
    cachePeak && upPeak
      ? `Two populations: cache answers cluster around ${duration(cachePeak)} while upstream answers cluster around ${duration(upPeak)}, roughly ${multiple(upPeak, cachePeak)} slower. `
      : "";
  return `${peaks}Bins are log-spaced, ${data.meta.bins_per_decade} per decade. Dashed lines mark percentiles for ${scope}.`;
}

function histogramTooltip(bin) {
  const { keys, denominator, cum, isLog } = histView;
  const total = binSum(bin, keys);
  const rows = keys
    .filter((k) => isLog || k === "forwarded")
    .map((k) => [swatchLabel(seriesColor(k), SOURCE_BY_KEY[k].label), `${fmt.int(bin.counts[k] || 0)} <span class="muted">${fmt.share(bin.counts[k] || 0, total)}</span>`]);
  return `<div class="tt-title">${duration(bin.lo)} – ${duration(bin.hi)}</div>
    <div class="tt-value">${fmt.int(total)}<span class="tt-unit">queries · ${fmt.share(total, denominator)} of ${isLog ? "answered" : "upstream"}</span></div>
    ${keys.length > 1 ? factList(rows) : ""}
    <div class="tt-sub">Cumulative</div>
    ${factList([[`Answered within ${duration(bin.hi)}`, fmt.pct(cum[bin.i], cum[bin.i] > 99 ? 2 : 1)]])}`;
}

function timelineTooltip(d) {
  const title = state.timeline === "hour" ? `${formatHour(d.key)} – ${formatHour((d.key + 1) % 24)}` : formatDay(d.key);
  return `<div class="tt-title">${title}</div>
    ${factList([
      ["All queries", fmt.int(d.queries)],
      ["Sent upstream", fmt.int(d.forwarded)],
      ["Cache hit rate", d.cache_hit == null ? "–" : fmt.pct(d.cache_hit * 100)],
    ])}
    <div class="tt-sub">Upstream reply time</div>
    ${factList([
      ...QUANTILES.slice()
        .reverse()
        .map((q) => [swatchLabel(quantileColor(q.key), q.name, "line"), duration(d[q.key])]),
      ["Mean", duration(d.mean)],
      ["Max", duration(d.max)],
    ])}`;
}

function renderHistogramTable() {
  const { bins, keys, isLog, cum } = histView;
  const shown = isLog ? keys : ["forwarded"];
  $("hist-table").innerHTML = `<table class="data-table compact">
    <thead><tr><th scope="col">Reply time</th>${shown.map((k) => `<th scope="col" class="num">${SOURCE_BY_KEY[k].label}</th>`).join("")}<th scope="col" class="num">Total</th><th scope="col" class="num">Cumulative</th></tr></thead>
    <tbody>${bins
      .map(
        (b) =>
          `<tr><th scope="row">${duration(b.lo)} – ${duration(b.hi)}</th>${shown.map((k) => `<td class="num">${fmt.int(b.counts[k] || 0)}</td>`).join("")}<td class="num">${fmt.int(binSum(b, shown))}</td><td class="num">${fmt.pct(cum[b.i], 2)}</td></tr>`,
      )
      .join("")}</tbody></table>`;
}

function updateHistogram() {
  const isLog = state.range === "log";
  const keys = isLog ? SOURCE_KEYS.filter((k) => state.visible.has(k)) : ["forwarded"];
  const bins = isLog ? data.bins : data.linearBins;
  const denominator = isLog ? data.timedTotal : data.linear.total;
  const visibleTotal = isLog ? d3.sum(bins, (b) => binSum(b, keys)) : data.linear.total;
  let running = 0;
  const cum = bins.map((b) => {
    running += binSum(b, keys);
    return visibleTotal ? (running / visibleTotal) * 100 : 0;
  });

  histView = { bins, keys, isLog, denominator, cum, yMode: state.yMode, yScale: state.yScale, refs: histogramRefs(isLog, keys) };
  histView.ariaLabel = `Histogram of DNS reply times, ${isLog ? "log-spaced bins" : "upstream queries up to 250 ms"}`;

  $("hist-title").textContent = isLog ? "Reply time distribution" : `Upstream replies, 0–${data.meta.linear_max_ms} ms`;
  $("hist-desc").textContent = histogramDescription(isLog, keys);
  renderLegend($("legend"), {
    visible: state.visible,
    totals: data.sourceTotals,
    denominator: data.timedTotal,
    locked: !isLog,
    onToggle: (key) => {
      if (state.visible.has(key) && state.visible.size === 1) return;
      state.visible.has(key) ? state.visible.delete(key) : state.visible.add(key);
      updateHistogram();
      updateCdf();
    },
  });
  histogram.render(histView);
  renderHistogramTable();
}

function updateCdf() {
  const keys = SOURCE_KEYS.filter((k) => state.visible.has(k));
  const defs = keys.map((k) => ({ key: k, label: SOURCE_BY_KEY[k].label, color: seriesColor(k), keys: [k] }));
  if (keys.length > 1) defs.push({ key: "all", label: keys.length === SOURCE_KEYS.length ? "All queries" : "All visible", color: "var(--all-line)", keys });
  const series = cdfSeries(data.bins, defs);
  $("cdf-legend").innerHTML = series.map((s) => swatchLabel(s.color, s.label, "line")).join("");
  cdf.render({ series, domain: [data.bins[0].lo, data.bins.at(-1).hi] });
}

function updateTimeline() {
  const rows = data.timeline[state.timeline];
  $("timeline-desc").textContent =
    state.timeline === "hour"
      ? "Upstream reply time percentiles for each hour of the day, pooled across every day in the capture. Hover for the cache hit rate in that hour."
      : `Upstream reply time percentiles for each of the ${rows.length} days in the capture. Spikes usually line up with resolver timeouts.`;
  $("timeline-legend").innerHTML = QUANTILES.map((q) => swatchLabel(quantileColor(q.key), q.name, "line")).join("");
  timeline.render({ rows, mode: state.timeline, scale: state.timelineScale });
}

function updateBreakdown() {
  renderBreakdown($("breakdown"), $("breakdown-note"), data, state, (sort) => {
    state.sort = sort;
    updateBreakdown();
  });
}

function renderAll() {
  if (!data) return;
  tooltip.hide();
  updateHistogram();
  updateCdf();
  updateTimeline();
}

initTheme($("theme-toggle"), renderAll);
initSegmented(state, (key) => {
  tooltip.hide();
  if (["range", "yMode", "yScale"].includes(key)) updateHistogram();
  if (["timeline", "timelineScale"].includes(key)) updateTimeline();
  if (key === "breakdown") {
    state.sort = { key: "total", dir: "desc" };
    updateBreakdown();
  }
});

let lastWidth = 0;
let frame = 0;
new ResizeObserver(([entry]) => {
  const width = Math.round(entry.contentRect.width);
  if (width === lastWidth) return;
  lastWidth = width;
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(renderAll);
}).observe($("histogram"));

loadData()
  .then((loaded) => {
    data = loaded;
    $("subtitle").textContent = renderStats($("stats"), data);
    renderBudget($("budget"), data);
    renderSlowDomains($("slow-domains"), $("slow-domains-note"), data);
    renderSlowestQueries($("slowest"), data);
    $("generated").textContent = `Generated ${data.meta.generated_at.replace("T", " ")} from ${fmt.int(data.meta.total)} rows.`;
    $("source-notes").innerHTML = SOURCES.map((s) => `<li>${swatchLabel(seriesColor(s.key), `<strong>${s.label}</strong>`)} ${s.description}.</li>`).join("");
    updateBreakdown();
    renderAll();
  })
  .catch((error) => {
    $("histogram").innerHTML = `<div class="error">Could not load <code>reply_time_distribution.json</code>. Run <code>python3 app.py</code> first, then serve this folder over HTTP.<br><span class="muted">${error.message}</span></div>`;
  });
