import { els } from "./dom.js";

export function readFilters() {
  return {
    client: els.clientSelect.value,
    minEdge: +els.minEdge.value,
    maxNodes: +els.maxNodes.value,
    query: els.searchDomain.value.trim().toLowerCase(),
  };
}
