import { truncate } from "./format.js";

export function drawLabels(gZoom, nodes, labelMode) {
  const degreeSorted = nodes.map((d) => d.degree).sort(d3.ascending);
  const topCut = labelMode === "auto" ? d3.quantile(degreeSorted, 0.8) : -Infinity;

  return gZoom
    .append("g")
    .attr("class", "labels")
    .selectAll("text")
    .data(nodes, (d) => d.id)
    .join("text")
    .attr("class", "graph-label")
    .text((d) => truncate(d.domain, 30))
    .attr("font-size", 11)
    .attr("fill", "rgba(230,237,243,0.92)")
    .attr("paint-order", "stroke")
    .attr("stroke", "#04090f")
    .attr("stroke-width", 3)
    .attr("pointer-events", "none")
    .attr("opacity", (d) => {
      if (labelMode === "none") return 0;
      if (labelMode === "all") return 1;
      return d.degree >= topCut ? 1 : 0;
    });
}
