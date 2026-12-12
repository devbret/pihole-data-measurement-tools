import { DATA_FILE, QUERY_TYPES } from "./config.js";
import { share } from "./format.js";

const LATENCY_KEYS = [
  "reply_avg_ms",
  "reply_median_ms",
  "reply_p95_ms",
  "reply_max_ms",
  "upstream_avg_ms",
  "upstream_median_ms",
  "upstream_p95_ms",
];

function emptyHour(t) {
  const hour = {
    t,
    missing: true,
    queries: 0,
    blocked: 0,
    forwarded: 0,
    cached: 0,
    other: 0,
    clients: 0,
    domains: 0,
    failed: 0,
    nxdomain: 0,
    types: Object.fromEntries(QUERY_TYPES.map((k) => [k, 0])),
    top_domain: null,
    top_client: null,
  };
  LATENCY_KEYS.forEach((k) => (hour[k] = null));
  return hour;
}

function enrich(hour) {
  hour.date = new Date(hour.t * 1000);
  hour.hod = hour.date.getHours();
  hour.blocked_pct = share(hour.blocked, hour.queries);
  hour.cached_pct = share(hour.cached, hour.queries);
  hour.forwarded_pct = share(hour.forwarded, hour.queries);
  hour.nxdomain_pct = share(hour.nxdomain, hour.queries);
  hour.failed_pct = share(hour.failed, hour.queries);
  return hour;
}

export async function loadData() {
  const raw = await d3.json(DATA_FILE);
  const byT = new Map(raw.hours.map((h) => [h.t, h]));
  const first = raw.hours[0].t;
  const last = raw.hours[raw.hours.length - 1].t;
  const hours = [];
  for (let t = first; t <= last; t += 3600) {
    hours.push(enrich(byT.get(t) || emptyHour(t)));
  }

  const typical = d3.rollup(
    hours.filter((h) => !h.missing),
    (v) => d3.median(v, (h) => h.queries),
    (h) => h.hod,
  );

  return { meta: raw.meta, hours, typical, first, last };
}

export function hoursInRange(hours, range) {
  return hours.filter((h) => h.t >= range[0] && h.t <= range[1]);
}

export function missingRuns(hours) {
  const runs = [];
  let start = null;
  hours.forEach((h, i) => {
    if (h.missing && start == null) start = i;
    if ((!h.missing || i === hours.length - 1) && start != null) {
      const end = h.missing ? i : i - 1;
      runs.push({ from: hours[start], to: hours[end], length: end - start + 1 });
      start = null;
    }
  });
  return runs;
}
