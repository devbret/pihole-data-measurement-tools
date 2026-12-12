const touches = (l, id) => id != null && (l.source.id === id || l.target.id === id);

export function highlightFocus(link, node, label, links, focusNodeId) {
  const neighbors = new Set([focusNodeId]);
  links.forEach((l) => {
    if (l.source.id === focusNodeId) neighbors.add(l.target.id);
    if (l.target.id === focusNodeId) neighbors.add(l.source.id);
  });

  link
    .attr("stroke", (l) => (touches(l, focusNodeId) ? "rgba(167,139,250,0.75)" : "rgba(125,211,252,0.12)"))
    .attr("opacity", (l) => (touches(l, focusNodeId) ? 1 : 0.28));

  node.attr("opacity", (n) => (neighbors.has(n.id) ? 1 : 0.35));
  label.attr("opacity", function (n) {
    const current = +this.getAttribute("opacity");
    return neighbors.has(n.id) ? current : Math.min(current, 0.35);
  });
}

export function highlightSelection(gZoom, selId, focusNodeId, linkOpacity = 0.7) {
  gZoom
    .selectAll("circle.graph-node")
    .attr("stroke-width", (n) => (n.id === selId ? 2.8 : n.id === focusNodeId ? 2.2 : 1))
    .attr("stroke", (n) => (n.id === selId || n.id === focusNodeId ? "white" : "rgba(230,237,243,0.25)"));

  gZoom
    .selectAll("line.graph-link")
    .attr("stroke", (l) =>
      touches(l, selId)
        ? "rgba(125,211,252,0.95)"
        : touches(l, focusNodeId)
        ? "rgba(167,139,250,0.75)"
        : selId == null && focusNodeId == null
        ? "rgba(125,211,252,0.25)"
        : "rgba(125,211,252,0.12)"
    )
    .attr("opacity", (l) => {
      if (selId != null) return touches(l, selId) ? 1 : 0.4;
      if (focusNodeId != null) return touches(l, focusNodeId) ? 1 : 0.28;
      return linkOpacity;
    });
}
