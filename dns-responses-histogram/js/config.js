export const DATA_FILE = "reply_time_distribution.json";

export const SOURCES = [
  { key: "cache", label: "Cache", description: "Answered from Pi-hole's cache, including stale entries" },
  { key: "forwarded", label: "Upstream", description: "Forwarded to an upstream resolver, including retries" },
  { key: "blocked", label: "Blocked", description: "Blocked by gravity, regex, denylist or upstream" },
  { key: "other", label: "Other", description: "Duplicates of queries already in flight, and unknown statuses" },
];

export const SOURCE_KEYS = SOURCES.map((s) => s.key);
export const SOURCE_BY_KEY = Object.fromEntries(SOURCES.map((s) => [s.key, s]));

export const QUANTILES = [
  { key: "p50", label: "p50", name: "Median" },
  { key: "p90", label: "p90", name: "90th percentile" },
  { key: "p99", label: "p99", name: "99th percentile" },
];

export const seriesColor = (key) => `var(--s-${key})`;
export const quantileColor = (key) => `var(--q-${key})`;

export const DEFAULT_STATE = {
  range: "log",
  yMode: "count",
  yScale: "sqrt",
  timeline: "hour",
  timelineScale: "log",
  breakdown: "source",
};
