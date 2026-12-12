import { ALL_CLIENTS } from "./config.js";
import { fmtDay } from "./format.js";
import { getActiveTransitions } from "./graph.js";

export const DURATION_BUCKETS = [
  { label: "<1m", max: 60 },
  { label: "1–5m", max: 300 },
  { label: "5–15m", max: 900 },
  { label: "15–30m", max: 1800 },
  { label: "30–60m", max: 3600 },
  { label: "1–2h", max: 7200 },
  { label: "2–4h", max: 14400 },
  { label: "4h+", max: Infinity },
];

export function sessionsForClient(sessions, client) {
  return client === ALL_CLIENTS ? sessions : sessions.filter((s) => s.client === client);
}

export function summarizeSessions(list) {
  if (!list.length) return null;
  const durations = list.map((s) => s.duration_sec || 0);
  const steps = list.map((s) => s.domains.length);
  const queries = d3.sum(list, (s) => s.query_count || 0);
  const unique = new Set();
  list.forEach((s) => s.domains.forEach((d) => unique.add(d)));
  const longest = list.reduce((a, b) => ((b.duration_sec || 0) > (a.duration_sec || 0) ? b : a));
  const deepest = list.reduce((a, b) => (b.domains.length > a.domains.length ? b : a));
  return {
    count: list.length,
    medianDuration: d3.median(durations),
    meanDuration: d3.mean(durations),
    totalDuration: d3.sum(durations),
    medianSteps: d3.median(steps),
    meanSteps: d3.mean(steps),
    queries,
    queriesPerSession: queries / list.length,
    uniqueDomains: unique.size,
    longest,
    deepest,
    first: d3.min(list, (s) => s._start),
    last: d3.max(list, (s) => s._end),
    clients: new Set(list.map((s) => s.client)).size,
  };
}

export function sessionsPerDay(list) {
  if (!list.length) return [];
  const counts = d3.rollup(
    list,
    (v) => v.length,
    (s) => +d3.timeDay.floor(s._start)
  );
  const [lo, hi] = d3.extent(list, (s) => s._start);
  return d3.timeDay.range(d3.timeDay.floor(lo), d3.timeDay.offset(d3.timeDay.floor(hi), 1)).map((day) => ({
    key: +day,
    date: day,
    label: fmtDay(day),
    value: counts.get(+day) || 0,
  }));
}

export function hourOfDay(list) {
  const hours = new Array(24).fill(0);
  list.forEach((s) => hours[s._start.getHours()]++);
  return hours.map((value, h) => ({ key: h, label: String(h), value, hour: h }));
}

export function weekdayCounts(list) {
  const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const counts = new Array(7).fill(0);
  list.forEach((s) => counts[s._start.getDay()]++);
  return names.map((label, i) => ({ key: i, label, value: counts[i] }));
}

export function durationBuckets(list) {
  const counts = new Array(DURATION_BUCKETS.length).fill(0);
  list.forEach((s) => {
    const d = s.duration_sec || 0;
    const i = DURATION_BUCKETS.findIndex((b) => d < b.max);
    counts[i]++;
  });
  return DURATION_BUCKETS.map((b, i) => ({ key: i, label: b.label, value: counts[i] }));
}

export function peakOf(series) {
  if (!series.length) return null;
  return series.reduce((a, b) => (b.value > a.value ? b : a));
}

export function topDomainAppearances(list, n = 10) {
  const counts = new Map();
  const sessionsWith = new Map();
  list.forEach((s) => {
    const seen = new Set();
    s.domains.forEach((d) => {
      counts.set(d, (counts.get(d) || 0) + 1);
      if (!seen.has(d)) {
        seen.add(d);
        sessionsWith.set(d, (sessionsWith.get(d) || 0) + 1);
      }
    });
  });
  return Array.from(counts, ([domain, value]) => ({
    domain,
    value,
    sessions: sessionsWith.get(domain) || 0,
    coverage: (sessionsWith.get(domain) || 0) / Math.max(1, list.length),
  }))
    .sort((a, b) => b.value - a.value)
    .slice(0, n);
}

export function boundaryDomains(list, which, n = 6) {
  const counts = new Map();
  list.forEach((s) => {
    const d = which === "entry" ? s.domains[0] : s.domains[s.domains.length - 1];
    counts.set(d, (counts.get(d) || 0) + 1);
  });
  return Array.from(counts, ([domain, value]) => ({
    domain,
    value,
    share: value / Math.max(1, list.length),
  }))
    .sort((a, b) => b.value - a.value)
    .slice(0, n);
}

export function clientBreakdown(sessions) {
  return Array.from(
    d3.rollup(
      sessions,
      (v) => ({
        sessions: v.length,
        queries: d3.sum(v, (s) => s.query_count || 0),
        duration: d3.sum(v, (s) => s.duration_sec || 0),
      }),
      (s) => s.client
    ),
    ([client, v]) => ({ client, ...v })
  ).sort((a, b) => b.sessions - a.sessions);
}

const indexCache = new Map();

export function transitionIndex(ctx, client) {
  if (indexCache.has(client)) return indexCache.get(client);
  const active = getActiveTransitions(ctx.transitions, ctx.byClient, client);
  const out = new Map();
  const inn = new Map();
  const outTotal = new Map();
  const inTotal = new Map();
  let total = 0;
  active.links.forEach((l) => {
    const s = typeof l.source === "object" ? l.source.id : l.source;
    const t = typeof l.target === "object" ? l.target.id : l.target;
    if (!out.has(s)) out.set(s, new Map());
    if (!inn.has(t)) inn.set(t, new Map());
    out.get(s).set(t, (out.get(s).get(t) || 0) + l.value);
    inn.get(t).set(s, (inn.get(t).get(s) || 0) + l.value);
    outTotal.set(s, (outTotal.get(s) || 0) + l.value);
    inTotal.set(t, (inTotal.get(t) || 0) + l.value);
    total += l.value;
  });
  const idx = { out, inn, outTotal, inTotal, total, links: active.links };
  indexCache.set(client, idx);
  return idx;
}

export function topTransitions(ctx, client, n = 8) {
  const idx = transitionIndex(ctx, client);
  const rows = [];
  idx.out.forEach((targets, s) => {
    targets.forEach((value, t) => rows.push({ s, t, value, p: value / (idx.outTotal.get(s) || 1) }));
  });
  return rows.sort((a, b) => b.value - a.value).slice(0, n);
}

export function domainProfile(domain, list) {
  let occurrences = 0;
  let entries = 0;
  let exits = 0;
  let solo = 0;
  const positions = [];
  const clients = new Map();
  const hours = new Array(24).fill(0);
  const durations = [];
  list.forEach((s) => {
    const n = s.domains.length;
    let hit = false;
    s.domains.forEach((d, i) => {
      if (d !== domain) return;
      occurrences++;
      hit = true;
      positions.push(n > 1 ? i / (n - 1) : 0);
    });
    if (!hit) return;
    if (s.domains[0] === domain) entries++;
    if (s.domains[n - 1] === domain) exits++;
    clients.set(s.client, (clients.get(s.client) || 0) + 1);
    hours[s._start.getHours()]++;
    durations.push(s.duration_sec || 0);
    if (s.domains.filter((d) => d === domain).length === 1) solo++;
  });
  const sessions = list.length;
  return {
    sessions,
    occurrences,
    perSession: occurrences / Math.max(1, sessions),
    entries,
    exits,
    entryRate: entries / Math.max(1, sessions),
    exitRate: exits / Math.max(1, sessions),
    oneShot: solo / Math.max(1, sessions),
    avgPosition: d3.mean(positions),
    medianDuration: d3.median(durations),
    clients: Array.from(clients, ([client, value]) => ({ client, value })).sort((a, b) => b.value - a.value),
    hours: hours.map((value, h) => ({ key: h, label: String(h), value, hour: h })),
  };
}

export function positionLabel(p) {
  if (p == null) return "—";
  if (p < 0.2) return "Opener";
  if (p < 0.4) return "Early";
  if (p < 0.6) return "Mid-session";
  if (p < 0.8) return "Late";
  return "Closer";
}

export function balanceLabel(b) {
  if (b == null || !Number.isFinite(b)) return "—";
  if (b > 0.33) return "Source (leads elsewhere)";
  if (b < -0.33) return "Sink (reached from others)";
  return "Pass-through";
}
