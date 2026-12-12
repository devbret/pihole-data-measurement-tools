export const DATA_FILE = "dns_search_index.json";

export const OUTCOMES = [
  { key: "cached", label: "Cached", color: "var(--s1)" },
  { key: "forwarded", label: "Forwarded", color: "var(--s2)" },
  { key: "blocked", label: "Blocked", color: "var(--s3)" },
  { key: "other", label: "In progress / other", color: "var(--s4)" },
];

export const BLOCKED = 2;
export const CACHED = 0;

export const MODES = [
  { value: "contains", label: "Contains" },
  { value: "suffix", label: "Domain + subdomains" },
  { value: "exact", label: "Exact" },
  { value: "regex", label: "Regex" },
];

export const MODE_HINTS = {
  contains: "Matches any domain containing a term. Separate terms with spaces to match any of them, prefix a term with - to exclude it, and use * as a wildcard.",
  suffix: "Matches a domain and everything beneath it, so google.com also finds mail.google.com. Prefix a term with - to exclude it.",
  exact: "Matches whole domain names only. Separate several names with spaces.",
  regex: "Treats the whole query as a case-insensitive JavaScript regular expression.",
};

export const SORTS = [
  { key: "count", label: "Queries", dir: "desc", value: (r) => r.count },
  { key: "name", label: "Domain", dir: "asc", value: (r) => r.sortName },
  { key: "blocked", label: "Blocked", dir: "desc", value: (r) => r.blockedPct },
  { key: "cached", label: "Cached", dir: "desc", value: (r) => r.cachedPct },
  { key: "clients", label: "Clients", dir: "desc", value: (r) => r.clientCount },
  { key: "reply", label: "Upstream", dir: "desc", value: (r) => r.avgReply ?? -1 },
  { key: "days", label: "Active days", dir: "desc", value: (r) => r.activeDays },
  { key: "first", label: "First seen", dir: "asc", value: (r) => r.first },
  { key: "last", label: "Last seen", dir: "desc", value: (r) => r.last },
];

export const PAGE_SIZE = 50;
export const SUGGESTION_COUNT = 8;
export const BREAKDOWN_LIMIT = 8;
