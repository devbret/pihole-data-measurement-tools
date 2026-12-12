export const DATA_FILE = "domain_tree.json";
export const DURATION = 450;
export const ROW_HEIGHT = 26;
export const DEPTH_GAP = 44;
export const MAX_LABEL_CHARS = 36;
export const CHILD_PAGE = 40;
export const NODE_RADIUS = [4, 15];
export const LINK_WIDTH = [1.25, 9];
export const ZOOM_EXTENT = [0.15, 4];
export const TABLE_ROW_LIMIT = 250;
export const DETAIL_LIST_LIMIT = 8;

export const OUTCOMES = [
  { key: "cached", label: "Cached", color: "var(--s1)" },
  { key: "forwarded", label: "Forwarded", color: "var(--s2)" },
  { key: "blocked", label: "Blocked", color: "var(--s3)" },
  { key: "other", label: "Other", color: "var(--s4)" },
];

export const COLOR_METRICS = {
  blockedShare: { label: "Blocked share", kind: "share", scale: "linear", value: (d) => d.blockedShare },
  cachedShare: { label: "Cached share", kind: "share", scale: "linear", value: (d) => d.cachedShare },
  median: { label: "Upstream median", kind: "duration", scale: "log", value: (d) => d.median },
  clients: { label: "Clients", kind: "count", scale: "sqrt", value: (d) => d.clients },
  n: { label: "Queries", kind: "count", scale: "log", value: (d) => d.n },
  activeDays: { label: "Active days", kind: "count", scale: "linear", value: (d) => d.activeDays },
};

export const SIZE_METRICS = {
  n: { label: "Queries", value: (d) => d.n },
  hosts: { label: "Hostnames beneath", value: (d) => d.hosts },
  clients: { label: "Clients", value: (d) => d.clients },
  uniform: { label: "Uniform", value: () => 1 },
};

export const TABLE_COLUMNS = [
  { key: "id", label: "Hostname", dir: "asc", value: (d) => d.sortName },
  { key: "depth", label: "Level", dir: "asc", num: true, value: (d) => d.depth },
  { key: "n", label: "Queries", dir: "desc", num: true, value: (d) => d.n },
  { key: "own", label: "Direct", dir: "desc", num: true, value: (d) => d.own },
  { key: "hosts", label: "Hosts", dir: "desc", num: true, value: (d) => d.hosts },
  { key: "blockedShare", label: "Blocked", dir: "desc", num: true, value: (d) => d.blockedShare },
  { key: "cachedShare", label: "Cached", dir: "desc", num: true, value: (d) => d.cachedShare },
  { key: "clients", label: "Clients", dir: "desc", num: true, value: (d) => d.clients },
  { key: "median", label: "Upstream", dir: "desc", num: true, value: (d) => d.median ?? -1 },
  { key: "last", label: "Last seen", dir: "desc", num: true, value: (d) => d.last ?? 0 },
];
