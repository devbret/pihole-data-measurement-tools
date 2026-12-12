import { COLOR_SLOTS, OTHER_ID } from "./config.js";

const parseDate = d3.timeParse("%Y-%m-%d");

export async function loadReport(url) {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
  const raw = await response.json();
  if (!raw || !Array.isArray(raw.clients) || !Array.isArray(raw.dates)) {
    throw new Error("The JSON file uses an older format");
  }
  return raw;
}

export function seriesColor(colorKey) {
  return colorKey === "other" ? "var(--series-other)" : `var(--series-${colorKey})`;
}

export function buildModel(raw) {
  const dates = raw.dates.map(parseDate);
  if (dates.length === 0 || raw.clients.length === 0) throw new Error("The JSON file contains no queries");

  const fitsAll = raw.clients.length <= COLOR_SLOTS + 1;
  const clients = raw.clients.map((c, i) => ({
    ...c,
    rank: i + 1,
    colorKey: fitsAll || i < COLOR_SLOTS ? i + 1 : "other",
  }));

  const named = clients.filter((c) => c.colorKey !== "other");
  const tail = clients.filter((c) => c.colorKey === "other");
  const groups = named.map((c) => ({ id: c.client, label: c.client, colorKey: c.colorKey, members: [c] }));
  if (tail.length) {
    groups.push({ id: OTHER_ID, label: `Other (${tail.length} clients)`, colorKey: "other", members: tail });
  }

  return {
    dates,
    clients,
    groups,
    tail,
    byClient: new Map(clients.map((c) => [c.client, c])),
    overall: raw.overall,
    generatedAt: raw.generated_at,
    source: raw.source,
  };
}

export function sumDaily(members, metric) {
  const out = new Array(members[0].daily[metric].length).fill(0);
  members.forEach((m) => m.daily[metric].forEach((v, i) => (out[i] += v)));
  return out;
}

export function overallDaily(model, metric) {
  if (metric === "unique_domains") return model.overall.daily_unique_domains.slice();
  return sumDaily(model.clients, metric);
}

export function smooth(values, window) {
  if (window <= 1) return values.slice();
  let sum = 0;
  return values.map((v, i) => {
    sum += v;
    if (i >= window) sum -= values[i - window];
    return sum / Math.min(i + 1, window);
  });
}

function halfChange(values) {
  const half = Math.floor(values.length / 2);
  if (half === 0) return null;
  const before = d3.sum(values.slice(0, half));
  const after = d3.sum(values.slice(values.length - half));
  if (before === 0 && after === 0) return null;
  if (before === 0) return Infinity;
  return (after - before) / before;
}

export function clientRange(client, [i0, i1], dates) {
  const counts = client.daily.count.slice(i0, i1 + 1);
  const total = d3.sum(counts);
  const blocked = d3.sum(client.daily.blocked.slice(i0, i1 + 1));
  const cached = d3.sum(client.daily.cached.slice(i0, i1 + 1));
  const activeDays = counts.filter((v) => v > 0).length;
  const peakIndex = d3.maxIndex(counts);
  return {
    client,
    counts,
    total,
    blocked,
    cached,
    blockedRate: total ? blocked / total : null,
    cachedRate: total ? cached / total : null,
    activeDays,
    days: counts.length,
    avgPerActiveDay: activeDays ? total / activeDays : 0,
    peak: total ? { date: dates[i0 + peakIndex], count: counts[peakIndex] } : null,
    change: halfChange(counts),
  };
}

export function summarizeRange(model, range) {
  const [i0, i1] = range;
  const stats = model.clients.map((c) => clientRange(c, range, model.dates));
  const total = d3.sum(stats, (s) => s.total);
  stats.forEach((s) => (s.share = total ? s.total / total : 0));
  const daily = overallDaily(model, "count").slice(i0, i1 + 1);
  const busiest = d3.maxIndex(daily);
  const quietest = d3.minIndex(daily);
  const days = i1 - i0 + 1;
  const blocked = d3.sum(stats, (s) => s.blocked);
  const cached = d3.sum(stats, (s) => s.cached);
  return {
    stats,
    byClient: new Map(stats.map((s) => [s.client.client, s])),
    daily,
    total,
    days,
    blocked,
    cached,
    avgPerDay: total / days,
    busiest: { date: model.dates[i0 + busiest], count: daily[busiest] },
    quietest: { date: model.dates[i0 + quietest], count: daily[quietest] },
    top: d3.greatest(stats, (s) => s.total),
    activeClients: stats.filter((s) => s.total > 0).length,
    activeDays: daily.filter((v) => v > 0).length,
    change: halfChange(daily),
  };
}

export function punchcardSummary(punchcard) {
  const hours = d3.range(24).map((h) => d3.sum(punchcard, (row) => row[h]));
  const weekdays = punchcard.map((row) => d3.sum(row));
  const total = d3.sum(weekdays);
  return {
    hours,
    weekdays,
    total,
    busiestHour: d3.maxIndex(hours),
    busiestWeekday: d3.maxIndex(weekdays),
    nightShare: total ? d3.sum(hours.slice(0, 6)) / total : 0,
    weekendShare: total ? (weekdays[5] + weekdays[6]) / total : 0,
  };
}
