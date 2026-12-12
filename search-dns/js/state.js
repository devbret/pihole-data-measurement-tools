import { SORTS } from "./config.js";

const DEFAULTS = {
  q: "",
  mode: "contains",
  client: "all",
  outcome: "all",
  type: "any",
  sort: "count",
  dir: "desc",
  page: "1",
  domain: "",
};

export function readState() {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const state = { ...DEFAULTS };
  for (const key in DEFAULTS) {
    if (params.has(key)) state[key] = params.get(key);
  }
  if (!SORTS.some((s) => s.key === state.sort)) state.sort = DEFAULTS.sort;
  if (state.dir !== "asc" && state.dir !== "desc") state.dir = DEFAULTS.dir;
  state.page = Math.max(1, parseInt(state.page, 10) || 1);
  return state;
}

export function writeState(state) {
  const params = new URLSearchParams();
  for (const key in DEFAULTS) {
    const value = String(state[key]);
    if (value !== DEFAULTS[key]) params.set(key, value);
  }
  const hash = params.toString();
  const url = `${window.location.pathname}${window.location.search}${hash ? `#${hash}` : ""}`;
  window.history.replaceState(null, "", url);
}
