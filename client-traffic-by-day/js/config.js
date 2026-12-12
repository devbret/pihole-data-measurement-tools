export const JSON_FILE = "client_dns_query_counts.json";
export const COLOR_SLOTS = 7;
export const SMOOTH_WINDOW = 7;
export const OTHER_ID = "__other";
export const TYPE_SLOTS = 6;

export const METRICS = {
  count: { label: "Queries", noun: "queries", stackable: true },
  blocked: { label: "Blocked", noun: "blocked queries", stackable: true },
  cached: { label: "Cached", noun: "cached answers", stackable: true },
  unique_domains: { label: "Unique domains", noun: "unique domains", stackable: false },
};

export const CATEGORY_LABELS = {
  forwarded: "Forwarded upstream",
  cached: "Answered from cache",
  blocked: "Blocked",
  retried: "Retried",
  other: "Other / in progress",
};

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
