export const formatCount = d3.format(",");

export function formatCompact(value) {
  if (value == null || Number.isNaN(value)) return "—";
  if (Math.abs(value) < 1000) return d3.format(",.3~r")(value);
  return d3.format(".3~s")(value).replace("G", "B");
}

export function formatAverage(value) {
  if (value == null || Number.isNaN(value)) return "—";
  if (value === 0) return "0";
  if (value < 10) return d3.format(",.2~f")(value);
  return d3.format(",.0f")(value);
}

export function formatShare(value) {
  if (value == null || Number.isNaN(value)) return "—";
  if (value > 0 && value < 0.001) return "<0.1%";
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

export function formatHour(hour) {
  return `${String(hour).padStart(2, "0")}:00`;
}

export function formatHourRange(hour) {
  return `${formatHour(hour)}–${formatHour((hour + 1) % 24)}`;
}

export function formatTimestamp(timestamp) {
  return d3.timeFormat("%b %-d, %Y %H:%M")(new Date(timestamp * 1000));
}

export function formatDate(timestamp) {
  return d3.timeFormat("%b %-d, %Y")(new Date(timestamp * 1000));
}

export function escapeHtml(text) {
  return String(text).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
}
