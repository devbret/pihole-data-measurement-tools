import { fmt } from "./format.js";

export const DATA_FILE = "hourly_metrics.json";

export const OUTCOMES = [
  { key: "cached", label: "Cached", color: "var(--s1)" },
  { key: "forwarded", label: "Forwarded", color: "var(--s2)" },
  { key: "blocked", label: "Blocked", color: "var(--s3)" },
  { key: "other", label: "In progress / other", color: "var(--s4)" },
];

export const QUERY_TYPES = ["A", "AAAA", "HTTPS", "PTR", "other"];

export const PRESETS = [
  { key: "24h", label: "24 hours", hours: 24 },
  { key: "7d", label: "7 days", hours: 24 * 7 },
  { key: "30d", label: "30 days", hours: 24 * 30 },
  { key: "all", label: "All", hours: Infinity },
];

export const VIEWS = {
  volume: {
    label: "Query volume",
    kind: "stack",
    series: OUTCOMES,
    format: fmt.int,
    tick: fmt.compact,
    yLabel: "Queries per hour",
    description: "Queries answered each hour, stacked by how Pi-hole handled them.",
  },
  share: {
    label: "Outcome mix",
    kind: "stack",
    normalize: true,
    series: OUTCOMES,
    format: (v) => fmt.pct(v),
    tick: (v) => `${v}%`,
    yLabel: "Share of hourly queries",
    description: "The same outcomes as a share of each hour, so quiet and busy hours compare fairly.",
  },
  latency: {
    label: "Upstream latency",
    kind: "line",
    logable: true,
    series: [
      { key: "upstream_median_ms", label: "Median", color: "var(--s1)" },
      { key: "upstream_avg_ms", label: "Mean", color: "var(--s2)" },
      { key: "upstream_p95_ms", label: "95th percentile", color: "var(--s3)" },
    ],
    format: fmt.ms,
    tick: fmt.msTick,
    yLabel: "Reply time from upstream (ms)",
    description: "How long forwarded queries waited on the upstream resolver. Cached and blocked replies are excluded.",
  },
  domains: {
    label: "Unique domains",
    kind: "line",
    series: [{ key: "domains", label: "Unique domains", color: "var(--s1)" }],
    format: fmt.int,
    tick: fmt.compact,
    yLabel: "Distinct domains per hour",
    description: "How many different domain names were looked up in each hour.",
  },
  clients: {
    label: "Active clients",
    kind: "line",
    step: true,
    series: [{ key: "clients", label: "Active clients", color: "var(--s1)" }],
    format: fmt.int,
    tick: fmt.int,
    yLabel: "Clients sending queries",
    description: "Number of distinct devices that sent at least one query in each hour.",
  },
  errors: {
    label: "Errors & NXDOMAIN",
    kind: "line",
    series: [
      { key: "nxdomain_pct", label: "NXDOMAIN", color: "var(--s1)" },
      { key: "failed_pct", label: "SERVFAIL / REFUSED", color: "var(--s2)" },
    ],
    format: (v) => fmt.pct(v, 2),
    tick: (v) => `${v}%`,
    yLabel: "Share of hourly queries",
    description: "Replies for names that do not exist, and replies where resolution failed outright.",
  },
};
