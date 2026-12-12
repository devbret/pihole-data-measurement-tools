export function drawNodes(gZoom, nodes, nodeScale, color, focusNodeId) {
  const glowCut = d3.quantile(nodes.map((n) => n.degree).sort(d3.ascending), 0.95);
  nodes.forEach((d) => (d.r = nodeScale(d.count)));
  return gZoom
    .append("g")
    .attr("class", "nodes")
    .selectAll("circle")
    .data(nodes, (d) => d.id)
    .join("circle")
    .attr("class", "graph-node")
    .attr("r", (d) => d.r)
    .attr("fill", (d) => color(d.balance))
    .attr("stroke", (d) => (d.id === focusNodeId ? "white" : "rgba(230,237,243,0.25)"))
    .attr("stroke-width", (d) => (d.id === focusNodeId ? 2.2 : 1))
    .attr("filter", (d) => (d.degree > glowCut ? "url(#glow)" : null))
    .style("cursor", "pointer");
}
