import { TOP_NEIGHBORS } from "./config.js";

const topEntries = (weights) =>
  weights ? Array.from(weights.entries()).sort((a, b) => b[1] - a[1]).slice(0, TOP_NEIGHBORS) : [];

export function topNeighbors(idx, nodeId) {
  return { predTop: topEntries(idx.inn.get(nodeId)), succTop: topEntries(idx.out.get(nodeId)) };
}
