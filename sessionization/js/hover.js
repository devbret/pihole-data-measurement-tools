export function attachHover(svg, node, link, label, links) {
  const adj = new Map();
  links.forEach((l) => {
    if (!adj.has(l.source.id)) adj.set(l.source.id, new Set());
    if (!adj.has(l.target.id)) adj.set(l.target.id, new Set());
    adj.get(l.source.id).add(l.target.id);
    adj.get(l.target.id).add(l.source.id);
  });

  node
    .on("mouseover.hl", (event, d) => {
      const near = adj.get(d.id) || new Set();
      svg.classed("hovering", true);
      node.classed("nb", (n) => n.id === d.id || near.has(n.id));
      label.classed("nb", (n) => n.id === d.id || near.has(n.id));
      link
        .classed("nb-out", (l) => l.source.id === d.id)
        .classed("nb-in", (l) => l.target.id === d.id);
    })
    .on("mouseout.hl", () => {
      svg.classed("hovering", false);
      node.classed("nb", false);
      label.classed("nb", false);
      link.classed("nb-out", false).classed("nb-in", false);
    });
}
