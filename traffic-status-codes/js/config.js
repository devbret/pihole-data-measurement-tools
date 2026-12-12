export const DATA_FILE = "status_counts_by_hour.json";

export const GROUPS = {
  allowed: { label: "Allowed", color: "#16a34a" },
  blocked: { label: "Blocked", color: "#e5484d" },
  other: { label: "Other", color: "#8e6bd8" },
};

export const STATUS_COLORS = {
  0: "#9aa0a6",
  1: "#e5484d",
  2: "#3b82f6",
  3: "#16a34a",
  4: "#f97316",
  5: "#f59e0b",
  6: "#d6409f",
  7: "#be185d",
  8: "#9f1239",
  9: "#fb7185",
  10: "#ea580c",
  11: "#ca8a04",
  12: "#64748b",
  13: "#94a3b8",
  14: "#8e6bd8",
  15: "#a16207",
  16: "#e879f9",
  17: "#84cc16",
};

export const FALLBACK_COLORS = ["#0ea5e9", "#14b8a6", "#a3a3a3", "#c084fc"];

export const CACHED_CODES = ["3", "17"];
export const FORWARDED_CODES = ["2"];

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export const AXES = {
  hour: { label: "Hour of day", noun: "hour" },
  weekday: { label: "Day of week", noun: "weekday" },
  day: { label: "Calendar day", noun: "day" },
};
