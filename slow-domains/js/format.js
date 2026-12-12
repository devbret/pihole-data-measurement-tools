export const formatCount = d3.format(",");

export function formatShare(value) {
  if (value == null || Number.isNaN(value)) return "—";
  if (value > 0 && value < 0.001) return "<0.1%";
  return d3.format(".1%")(value);
}

export function formatRatio(value) {
  if (!Number.isFinite(value)) return "—";
  return value >= 10 ? d3.format(",.0f")(value) + "×" : d3.format(".1f")(value) + "×";
}

export function formatDuration(seconds) {
  if (seconds == null || Number.isNaN(seconds)) return "—";
  const abs = Math.abs(seconds);
  if (abs === 0) return "0 ms";
  if (abs < 0.001) return `${d3.format(".3~r")(seconds * 1e6)} µs`;
  if (abs < 1) return `${d3.format(".3~r")(seconds * 1e3)} ms`;
  if (abs < 120) return `${d3.format(".3~r")(seconds)} s`;
  if (abs < 7200) return `${d3.format(".1f")(seconds / 60)} min`;
  return `${d3.format(",.1f")(seconds / 3600)} h`;
}

export function formatEdge(seconds) {
  if (seconds < 0.001) return `${Math.round(seconds * 1e6)}µs`;
  if (seconds < 1) return `${Math.round(seconds * 1e3)}ms`;
  return `${seconds}s`;
}

export function formatMetric(kind, value) {
  if (kind === "duration") return formatDuration(value);
  if (kind === "share") return formatShare(value);
  return formatCount(value);
}

export function formatDate(timestamp) {
  return d3.timeFormat("%b %-d, %Y")(new Date(timestamp * 1000));
}

export function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
