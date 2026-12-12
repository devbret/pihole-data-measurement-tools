export const formatCount = d3.format(",");
export const formatCompact = d3.format("~s");

export function formatShare(value) {
  if (value == null || Number.isNaN(value)) return "—";
  if (value > 0 && value < 0.001) return "<0.1%";
  if (value < 1 && value > 0.999) return ">99.9%";
  return d3.format(".1%")(value);
}

export function formatDuration(seconds) {
  if (seconds == null || Number.isNaN(seconds)) return "—";
  const abs = Math.abs(seconds);
  if (abs === 0) return "0 ms";
  if (abs < 0.001) return `${d3.format(".3~r")(seconds * 1e6)} µs`;
  if (abs < 1) return `${d3.format(".3~r")(seconds * 1e3)} ms`;
  return `${d3.format(".3~r")(seconds)} s`;
}

export function formatMetric(kind, value) {
  if (value == null || Number.isNaN(value)) return "—";
  if (kind === "duration") return formatDuration(value);
  if (kind === "share") return formatShare(value);
  return formatCount(Math.round(value));
}

export function formatDate(timestamp) {
  if (timestamp == null) return "—";
  return d3.timeFormat("%b %-d, %Y")(new Date(timestamp * 1000));
}

export function formatDateTime(timestamp) {
  if (timestamp == null) return "—";
  return d3.timeFormat("%b %-d, %Y %H:%M")(new Date(timestamp * 1000));
}

export function formatAgo(timestamp, reference) {
  if (timestamp == null) return "";
  const days = Math.floor((reference - timestamp) / 86400);
  if (days <= 0) return "on the last day";
  if (days === 1) return "1 day before the last record";
  return `${formatCount(days)} days before the last record`;
}

export function plural(n, word, many = `${word}s`) {
  return `${formatCount(n)} ${n === 1 ? word : many}`;
}

export function truncate(text, max) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
