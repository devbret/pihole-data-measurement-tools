const intFormat = d3.format(",");
const decFormat = d3.format(",.1f");
const siFormat = d3.format(".3~s");

export const fmt = {
  int: (v) => intFormat(Math.round(v)),
  dec: (v) => (Math.abs(v) >= 100 ? intFormat(Math.round(v)) : decFormat(v)),
  pct: (v) => (v > 0 && v < 0.1 ? "<0.1%" : `${d3.format(".1f")(v)}%`),
  ms: (v) => (v == null ? "–" : v < 10 ? `${d3.format(".2f")(v)} ms` : `${decFormat(v)} ms`),
  compact: (v) => (Math.abs(v) < 1000 ? fmt.int(v) : siFormat(v).replace("G", "B")),
};

export function share(part, whole) {
  return whole ? (part / whole) * 100 : 0;
}

const dateFormat = d3.timeFormat("%b %-d, %Y");
const shortDateFormat = d3.timeFormat("%b %-d");
const dateTimeFormat = d3.timeFormat("%b %-d, %Y %H:%M");
const weekdayFormat = d3.timeFormat("%a %b %-d, %Y");

export const formatDate = (ts) => dateFormat(new Date(ts * 1000));
export const formatDateTime = (ts) => dateTimeFormat(new Date(ts * 1000));
export const formatDay = (date) => weekdayFormat(date);
export const formatShortDay = (date) => shortDateFormat(date);

export function hourLabel(hour) {
  return `${String(hour).padStart(2, "0")}:00`;
}

export function relativeTo(ts, reference) {
  const seconds = Math.max(0, reference - ts);
  const units = [
    [86400, "day"],
    [3600, "hour"],
    [60, "minute"],
  ];
  for (const [size, name] of units) {
    if (seconds >= size) {
      const n = Math.floor(seconds / size);
      return `${n} ${name}${n === 1 ? "" : "s"} before the export ended`;
    }
  }
  return "at the end of the export";
}

export function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
