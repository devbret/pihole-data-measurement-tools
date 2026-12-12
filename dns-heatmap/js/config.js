export const DATA_FILE = "dns_heatmap_data.json";

export const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const BLUE_RAMP = [
  "#cce3fd",
  "#b6d5f8",
  "#9dc8f7",
  "#84b9f3",
  "#6aabf1",
  "#519ced",
  "#338ced",
  "#257de0",
  "#2370cd",
  "#1b64be",
  "#1757ac",
  "#0f4a96",
  "#0e3d7e",
];

export const RAMPS = {
  light: BLUE_RAMP,
  dark: [...BLUE_RAMP].reverse(),
};

export const DEFAULT_STATE = {
  metric: "avg",
  res: 30,
  scale: "sqrt",
};
