import { CACHED_CODES, FALLBACK_COLORS, FORWARDED_CODES, GROUPS, STATUS_COLORS, WEEKDAYS } from "./config.js";
import { formatHourRange } from "./format.js";

const parseDate = d3.timeParse("%Y-%m-%d");
const dayLabel = d3.timeFormat("%a, %b %-d, %Y");

function sumCodes(counts, codes) {
  return codes.reduce((sum, code) => sum + (counts[code] || 0), 0);
}

function decorate(bucket, groupOf) {
  const groups = { allowed: 0, blocked: 0, other: 0 };
  let total = 0;
  for (const [code, n] of Object.entries(bucket.counts)) {
    total += n;
    groups[groupOf.get(code) || "other"] += n;
  }
  const cached = sumCodes(bucket.counts, CACHED_CODES);
  const answered = cached + sumCodes(bucket.counts, FORWARDED_CODES);
  bucket.total = total;
  bucket.groups = groups;
  bucket.blockRate = total ? groups.blocked / total : 0;
  bucket.cacheRate = answered ? cached / answered : null;
  return bucket;
}

export function prepareData(raw) {
  const total = raw.source.rows;
  const days = raw.source.days || 1;

  const statuses = raw.statuses.map((s, i) => ({
    ...s,
    color: STATUS_COLORS[s.code] || FALLBACK_COLORS[i % FALLBACK_COLORS.length],
    share: total ? s.count / total : 0,
    perDay: s.count / days,
    hourly: raw.hourly.map((h) => h.counts[s.code] || 0),
    daily: raw.daily.map((d) => d.counts[s.code] || 0),
  }));
  const groupOf = new Map(statuses.map((s) => [s.code, s.group]));

  const weekdays = WEEKDAYS.map((label, w) => ({
    key: w,
    label,
    short: label.slice(0, 3),
    counts: {},
    divisor: raw.weekday_days[w] || 1,
  }));
  raw.weekday_hour.forEach((cell) => {
    const counts = weekdays[cell.weekday].counts;
    for (const [code, n] of Object.entries(cell.counts)) counts[code] = (counts[code] || 0) + n;
  });

  const buckets = {
    hour: raw.hourly.map((h) => ({
      key: h.hour,
      label: formatHourRange(h.hour),
      short: String(h.hour).padStart(2, "0"),
      counts: h.counts,
      divisor: days,
    })),
    weekday: weekdays,
    day: raw.daily.map((d) => {
      const date = parseDate(d.date);
      return { key: d.date, date, label: dayLabel(date), counts: d.counts, divisor: 1 };
    }),
  };
  Object.values(buckets).forEach((list) => list.forEach((b) => decorate(b, groupOf)));

  const grid = raw.weekday_hour.map((cell) =>
    decorate(
      { weekday: cell.weekday, hour: cell.hour, counts: cell.counts, divisor: raw.weekday_days[cell.weekday] || 1 },
      groupOf,
    ),
  );

  const overall = decorate(
    { counts: Object.fromEntries(statuses.map((s) => [s.code, s.count])) },
    groupOf,
  );

  return {
    source: raw.source,
    generated: raw.generated,
    statuses,
    byCode: new Map(statuses.map((s) => [s.code, s])),
    buckets,
    grid,
    overall,
  };
}

export function buildSeries(data, state) {
  if (state.grouping === "status") {
    return data.statuses
      .filter((s) => !state.hidden.has(s.code))
      .map((s) => ({ key: s.code, label: s.label, color: s.color, codes: [s.code] }));
  }
  return Object.entries(GROUPS)
    .map(([key, g]) => ({
      key,
      label: g.label,
      color: g.color,
      codes: data.statuses.filter((s) => s.group === key && !state.hidden.has(s.code)).map((s) => s.code),
    }))
    .filter((s) => s.codes.length);
}

export function seriesCount(bucket, series) {
  return sumCodes(bucket.counts, series.codes);
}
