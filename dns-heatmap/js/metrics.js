import { fmt } from "./format.js";

export const METRICS = {
  avg: {
    label: "Average queries per day",
    short: "Avg / day",
    description:
      "Queries in each time slot divided by how many times that weekday appears in the data, so weekdays with more samples are not overstated.",
    value: (r, occ) => (occ ? r.count / occ : 0),
    format: fmt.dec,
    zeroWhenMissing: true,
  },
  count: {
    label: "Total queries",
    short: "Queries",
    description: "Every DNS query seen in each time slot across the whole capture.",
    value: (r) => r.count,
    format: fmt.int,
    zeroWhenMissing: true,
  },
  blocked: {
    label: "Blocked queries",
    short: "Blocked",
    description: "Queries Pi-hole blocked through gravity, regex, denylist or upstream blocking.",
    value: (r) => r.blocked,
    format: fmt.int,
    zeroWhenMissing: true,
  },
  blocked_pct: {
    label: "Blocked share",
    short: "Blocked %",
    description: "Share of queries in each slot that were blocked. Slots with no traffic are left empty.",
    value: (r) => (r.count ? (r.blocked / r.count) * 100 : null),
    format: fmt.pct,
    zeroWhenMissing: false,
  },
  clients: {
    label: "Active clients",
    short: "Clients",
    description: "Distinct client addresses that sent at least one query in the slot.",
    value: (r) => r.clients,
    format: fmt.int,
    zeroWhenMissing: true,
  },
  domains: {
    label: "Unique domains",
    short: "Domains",
    description: "Distinct domain names requested in the slot, a measure of how varied the traffic is.",
    value: (r) => r.domains,
    format: fmt.int,
    zeroWhenMissing: true,
  },
  reply: {
    label: "Average reply time",
    short: "Reply time",
    description: "Mean time Pi-hole took to answer, including cached and upstream responses.",
    value: (r) => r.avg_reply_ms,
    format: fmt.ms,
    zeroWhenMissing: false,
  },
};

export function metricValue(metric, record, occ) {
  if (!record) return metric.zeroWhenMissing ? 0 : null;
  const v = metric.value(record, occ);
  return v == null || Number.isNaN(v) ? null : v;
}
