export const formatCount = d3.format(",");
export const formatDate = d3.timeFormat("%a, %b %-d %Y");
export const formatShortDate = d3.timeFormat("%b %-d");
export const formatDateTime = d3.timeFormat("%b %-d %Y, %H:%M");

export function formatCompact(value) {
  const abs = Math.abs(value);
  if (abs >= 1e4) return d3.format(".3~s")(value);
  if (abs >= 10 || value === 0) return d3.format(",.0f")(value);
  return d3.format(".1~f")(value);
}

export function formatValue(value, fractional = false) {
  if (!fractional) return formatCount(Math.round(value));
  return value >= 100 ? d3.format(",.0f")(value) : d3.format(",.1f")(value);
}

export function formatShare(value) {
  if (!Number.isFinite(value)) return "—";
  if (value > 0 && value < 0.001) return "<0.1%";
  return d3.format(".1%")(value);
}

export function formatMs(value) {
  if (value == null) return "—";
  return value >= 100 ? `${d3.format(",.0f")(value)} ms` : `${d3.format(".1f")(value)} ms`;
}

export function formatChange(change) {
  if (change == null) return "—";
  if (change === Infinity) return "New";
  const arrow = change > 0.005 ? "▲ " : change < -0.005 ? "▼ " : "";
  return arrow + d3.format("+.0%")(change).replace("-", "−");
}

export function plural(n, word, pluralWord = `${word}s`) {
  return `${formatCount(n)} ${n === 1 ? word : pluralWord}`;
}

export function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
