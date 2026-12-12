export const formatCount = d3.format(",");

export function formatShare(value) {
  if (value > 0 && value < 0.001) return "<0.1%";
  return d3.format(".1%")(value);
}

export function formatRatio(value) {
  return value >= 10 ? d3.format(",.0f")(value) + "×" : d3.format(".1f")(value) + "×";
}

export function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
