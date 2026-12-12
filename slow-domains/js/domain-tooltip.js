import { METRICS } from "./config.js";
import { escapeHtml, formatCount, formatDuration, formatMetric, formatShare } from "./format.js";
import { rows } from "./tooltip.js";

export function domainTooltip(d, metric) {
  const pairs = [
    ["Rank", `#${formatCount(d.rank)}`],
    [METRICS[metric].label, formatMetric(METRICS[metric].kind, d.value)],
    ["Queries", formatCount(d.n)],
    ["Median", formatDuration(d.stats.median)],
    ["p95", formatDuration(d.stats.p95)],
    ["Slowest", formatDuration(d.stats.max)],
    ["Slow", `${formatCount(d.slow)} · ${formatShare(d.slowShare)}`],
  ];
  return rows(escapeHtml(d.domain), pairs);
}
