const intFormat = d3.format(",");
const decFormat = d3.format(",.1f");
const siFormat = d3.format(".3~s");

export const fmt = {
  int: (v) => intFormat(Math.round(v)),
  dec: (v) => (Math.abs(v) >= 100 ? intFormat(Math.round(v)) : decFormat(v)),
  pct: (v) => `${d3.format(".1f")(v)}%`,
  ms: (v) => `${decFormat(v)} ms`,
  compact: (v) => (Math.abs(v) < 1000 ? fmt.dec(v) : siFormat(v).replace("G", "B")),
};

const pad = (n) => String(n).padStart(2, "0");

export function clock(minutes) {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

export function slotRange(slot, res) {
  const start = slot * res;
  return `${clock(start)}–${clock(start + res)}`;
}

const dateFormat = d3.timeFormat("%b %-d, %Y");
const dateTimeFormat = d3.timeFormat("%b %-d, %Y %H:%M");

export function formatDate(ts) {
  return dateFormat(new Date(ts * 1000));
}

export function formatDateTime(ts) {
  return dateTimeFormat(new Date(ts * 1000));
}

export function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
