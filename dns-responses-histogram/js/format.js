const intFormat = d3.format(",");
const fixed = (v, digits) => d3.format(`.${digits}f`)(v);

export const fmt = {
  int: (v) => intFormat(Math.round(v)),
  pct: (v, digits = 1) => `${fixed(v, digits)}%`,
  share: (part, whole) => {
    if (!whole) return "–";
    const pct = (part / whole) * 100;
    if (pct > 0 && pct < 0.1) return "<0.1%";
    return `${fixed(pct, 1)}%`;
  },
  compact: (v) => (Math.abs(v) < 10000 ? intFormat(Math.round(v)) : d3.format(".3~s")(v).replace("G", "B")),
};

function scaled(v) {
  if (v < 10) return fixed(v, 2);
  if (v < 100) return fixed(v, 1);
  return String(Math.round(v));
}

export function duration(ms) {
  if (ms == null || Number.isNaN(ms)) return "–";
  if (ms < 1) return `${scaled(ms * 1000)} µs`;
  if (ms < 1000) return `${scaled(ms)} ms`;
  return `${ms < 10000 ? fixed(ms / 1000, 2) : fixed(ms / 1000, 1)} s`;
}

export function tickDuration(ms) {
  if (ms < 1) return `${+(ms * 1000).toPrecision(3)} µs`;
  if (ms < 1000) return `${+ms.toPrecision(3)} ms`;
  return `${+(ms / 1000).toPrecision(3)} s`;
}

export function multiple(a, b) {
  if (!a || !b) return "–";
  const r = a / b;
  return r >= 100 ? `${fmt.compact(r)}×` : `${fixed(r, 1)}×`;
}

const dateFormat = d3.timeFormat("%b %-d, %Y");
const dateTimeFormat = d3.timeFormat("%b %-d, %H:%M:%S");
const shortDate = d3.timeFormat("%a, %b %-d");

export const formatDate = (ts) => dateFormat(new Date(ts * 1000));
export const formatDateTime = (ts) => dateTimeFormat(new Date(ts * 1000));
export const parseDay = d3.timeParse("%Y-%m-%d");
export const formatDay = (key) => shortDate(parseDay(key));
export const formatHour = (h) => `${String(h).padStart(2, "0")}:00`;

export function escapeHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
