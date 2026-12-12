import { state } from "./state.js";

export function createSimulation(graph, nodeScale, { strength, linkDist, width, height }, onTick) {
  return d3
    .forceSimulation(graph.nodes)
    .force(
      "link",
      d3
        .forceLink(graph.links)
        .id((d) => d.id)
        .distance(linkDist)
        .strength(0.12 + strength * 0.25)
    )
    .force("charge", d3.forceManyBody().strength(-70 - strength * 170))
    .force("center", d3.forceCenter(width / 2, height / 2))
    .force(
      "collide",
      d3.forceCollide().radius((d) => nodeScale(d.count) + 3)
    )
    .on("tick", onTick);
}

function endpoint(d) {
  const dx = d.target.x - d.source.x;
  const dy = d.target.y - d.source.y;
  const len = Math.hypot(dx, dy) || 1;
  const pad = (d.target.r || 0) + 2;
  const k = Math.max(0, (len - pad) / len);
  return { x: d.source.x + dx * k, y: d.source.y + dy * k };
}

export function positionElements(link, node, label) {
  link.each(function (d) {
    const end = endpoint(d);
    this.setAttribute("x1", d.source.x);
    this.setAttribute("y1", d.source.y);
    this.setAttribute("x2", end.x);
    this.setAttribute("y2", end.y);
  });

  node.attr("cx", (d) => d.x).attr("cy", (d) => d.y);
  label.attr("x", (d) => d.x + (d.r || 4) + 4).attr("y", (d) => d.y + 4);
}

export function attachDrag(node) {
  node
    .call(
      d3
        .drag()
        .on("start", (event, d) => {
          if (!event.active) state.sim.alphaTarget(0.3).restart();
          d.fx = d.x;
          d.fy = d.y;
        })
        .on("drag", (event, d) => {
          d.fx = event.x;
          d.fy = event.y;
        })
        .on("end", (event) => {
          if (!event.active) state.sim.alphaTarget(0);
        })
    )
    .on("dblclick", (event, d) => {
      event.stopPropagation();
      d.fx = null;
      d.fy = null;
      state.sim.alpha(0.4).restart();
    });
}
