export const JSON_FILE = "tlds_average_reply_times.json";
export const MIN_FONT_SIZE = 10;
export const MAX_FONT_SIZE = 96;
export const DEFAULT_WORD_LIMIT = 120;
export const DEFAULT_MIN_QUERIES = 5;
export const DEFAULT_THRESHOLD = 0.2;
export const DEFAULT_BASIS = "upstream";
export const DEFAULT_METRIC = "mean";
export const ZOOM_EXTENT = [0.5, 12];
export const ZOOM_STEP = 1.5;
export const TOP_BAR_COUNT = 15;
export const CLOUD_FONT = "'Segoe UI', 'Helvetica Neue', Helvetica, Arial, sans-serif";
export const LAYOUT_SEED = 11;
export const MIN_QUERY_OPTIONS = [1, 2, 3, 5, 10, 20, 50, 100, 250, 1000];
export const THRESHOLD_OPTIONS = [0.05, 0.1, 0.2, 0.5, 1, 2, 5];

export const BASES = {
  upstream: { label: "Upstream only", short: "upstream", note: "queries forwarded to an upstream resolver" },
  all: { label: "All queries", short: "all", note: "every query, including cache hits and blocks" },
};

export const METRICS = {
  mean: { label: "Mean reply time", short: "Mean", kind: "duration" },
  median: { label: "Median reply time", short: "Median", kind: "duration" },
  p95: { label: "95th percentile", short: "p95", kind: "duration" },
  max: { label: "Slowest reply", short: "Max", kind: "duration" },
  total: { label: "Total time waited", short: "Total", kind: "duration" },
  slow: { label: "Slow queries", short: "Slow", kind: "count" },
  slowShare: { label: "Share of slow queries", short: "Slow %", kind: "share" },
};
