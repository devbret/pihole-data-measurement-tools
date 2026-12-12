export function drawLinks(gZoom, links, linkScale, linkOpacity) {
  return gZoom
    .append("g")
    .attr("class", "links")
    .attr("stroke", "rgba(125,211,252,0.25)")
    .attr("stroke-linecap", "round")
    .selectAll("line")
    .data(links)
    .join("line")
    .attr("class", "graph-link")
    .attr("stroke-width", (d) => linkScale(d.value))
    .attr("marker-end", "url(#arrow)")
    .attr("opacity", linkOpacity);
}
