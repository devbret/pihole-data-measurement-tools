const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ESCAPES[c]);

export const fmtInt = (n) => (n == null || Number.isNaN(n) ? "—" : Math.round(n).toLocaleString());

export const fmtPct = (x, digits = 1) =>
  x == null || !Number.isFinite(x) ? "—" : `${(x * 100).toFixed(digits)}%`;

export const fmtNum = (x, digits = 1) =>
  x == null || !Number.isFinite(x) ? "—" : x.toFixed(digits);

export function fmtCompact(n) {
  if (n == null || !Number.isFinite(n)) return "—";
  if (Math.abs(n) < 1000) return String(Math.round(n));
  return d3.format(".3~s")(n).replace("G", "B");
}

export function fmtDuration(sec) {
  if (sec == null || !Number.isFinite(sec)) return "—";
  sec = Math.max(0, Math.round(sec));
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m}m ${String(sec % 60).padStart(2, "0")}s`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${String(m % 60).padStart(2, "0")}m`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
}

export function parseTime(s) {
  if (s instanceof Date) return s;
  return new Date(String(s).replace(/(\.\d{3})\d+/, "$1"));
}

export const fmtDay = (d) =>
  d.toLocaleDateString(undefined, { month: "short", day: "numeric" });

export const fmtDayLong = (d) =>
  d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });

export const fmtDateTime = (d) =>
  d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

export const fmtTime = (d) =>
  d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

export const fmtHour = (h) => `${String(h).padStart(2, "0")}:00`;

export const truncate = (s, n = 30) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
