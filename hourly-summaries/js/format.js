const intFormat = d3.format(",");
const compactFormat = d3.format(".3~s");

export const fmt = {
  int: (v) => (v == null ? "–" : intFormat(Math.round(v))),
  dec: (v) => (v == null ? "–" : Math.abs(v) >= 100 ? intFormat(Math.round(v)) : d3.format(",.1f")(v)),
  pct: (v, digits = 1) => (v == null ? "–" : `${d3.format(`.${digits}f`)(v)}%`),
  compact: (v) => (v == null ? "–" : Math.abs(v) < 10000 ? intFormat(Math.round(v)) : compactFormat(v)),
  ms(v) {
    if (v == null) return "–";
    if (v >= 1000) return `${d3.format(",.2f")(v / 1000)} s`;
    if (v >= 100) return `${Math.round(v)} ms`;
    if (v >= 1) return `${v.toFixed(1)} ms`;
    return `${v.toFixed(2)} ms`;
  },
  msTick(v) {
    if (v >= 1000) return `${d3.format("~g")(v / 1000)}s`;
    return `${d3.format("~g")(v)}`;
  },
};

export const share = (part, total) => (total ? (part / total) * 100 : null);

export const clock = d3.timeFormat("%H:%M");
export const shortHour = d3.timeFormat("%b %-d, %H:%M");
export const formatDate = d3.timeFormat("%b %-d, %Y");
const longDate = d3.timeFormat("%a, %b %-d %Y");

export function hourLabel(date) {
  return `${longDate(date)} · ${clock(date)}–${clock(new Date(date.getTime() + 3600e3))}`;
}

export function hodLabel(hod) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(hod)}:00–${pad((hod + 1) % 24)}:00`;
}

export function duration(hours) {
  if (hours < 48) return `${hours} ${hours === 1 ? "hour" : "hours"}`;
  const days = hours / 24;
  return `${Number.isInteger(days) ? days : days.toFixed(1)} days`;
}

export function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
