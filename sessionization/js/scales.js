export const balanceColor = d3.scaleDiverging(d3.interpolatePuOr).domain([-1, 0, 1]);

export function createScales(graph) {
  const linkScale = d3
    .scaleSqrt()
    .domain(d3.extent(graph.links, (d) => d.value))
    .range([0.6, 7]);

  const nodeScale = d3
    .scaleSqrt()
    .domain(d3.extent(graph.nodes, (d) => d.count))
    .range([3, 24]);

  return { linkScale, nodeScale, color: balanceColor };
}
