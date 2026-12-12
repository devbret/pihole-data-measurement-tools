import { appendDefs } from "./defs.js";
import { els } from "./dom.js";
import { currentGraph } from "./graph.js";
import { readFilters } from "./filters.js";
import { highlightFocus, highlightSelection } from "./highlight.js";
import { attachHover } from "./hover.js";
import { drawLabels } from "./labels.js";
import { drawLinks } from "./links.js";
import { drawNodes } from "./nodes.js";
import { renderOverview } from "./overview.js";
import { createScales } from "./scales.js";
import { selectDomain, updateSelection } from "./selection.js";
import { attachDrag, createSimulation, positionElements } from "./simulation.js";
import { state } from "./state.js";
import { attachLinkTooltip, attachNodeTooltip } from "./tooltip.js";
import { renderViewStats } from "./view-stats.js";

function showEmptyMessage(ctx) {
  ctx.gZoom.selectAll("*").remove();

  ctx.gZoom
    .append("text")
    .attr("x", ctx.width / 2)
    .attr("y", ctx.height / 2)
    .attr("text-anchor", "middle")
    .attr("fill", "rgba(230,237,243,0.8)")
    .attr("font-size", 14)
    .text("No data matches these filters.");
}

function updateFocusBanner(ctx) {
  if (state.focusNodeId == null) {
    els.focusBanner.hidden = true;
    return;
  }
  const name = ctx.nodeIndex.byId.get(state.focusNodeId)?.domain ?? state.focusNodeId;
  els.focusBanner.hidden = false;
  els.focusBanner.textContent = "";
  const label = document.createElement("span");
  label.innerHTML = "Focused on ";
  const b = document.createElement("b");
  b.className = "mono";
  b.textContent = name;
  label.appendChild(b);
  const btn = document.createElement("button");
  btn.className = "btn small ghost";
  btn.textContent = "Clear";
  btn.addEventListener("click", () => {
    state.focusNodeId = null;
    render(ctx);
  });
  els.focusBanner.append(label, btn);
}

export function render(ctx) {
  const filters = readFilters();
  const graph = currentGraph(ctx);
  state.graph = graph;

  renderViewStats(ctx, graph, { ...filters, focusNodeId: state.focusNodeId }, (dom) => selectDomain(ctx, dom));
  renderOverview(ctx, ctx.setClient);
  updateFocusBanner(ctx);

  if (!graph.nodes.length || !graph.links.length) {
    showEmptyMessage(ctx);
    if (state.sim) state.sim.stop();
    if (state.selectedNode) updateSelection(ctx, state.selectedNode);
    return;
  }

  ctx.gZoom.selectAll("*").remove();

  const linkOpacity = +els.linkOpacity.value;
  const { linkScale, nodeScale, color } = createScales(graph);

  appendDefs(ctx.svg);

  const link = drawLinks(ctx.gZoom, graph.links, linkScale, linkOpacity);
  const node = drawNodes(ctx.gZoom, graph.nodes, nodeScale, color, state.focusNodeId);
  const label = drawLabels(ctx.gZoom, graph.nodes, els.labelMode.value);

  if (state.sim) state.sim.stop();
  state.sim = createSimulation(
    graph,
    nodeScale,
    {
      strength: +els.strength.value,
      linkDist: +els.linkDist.value,
      width: ctx.width,
      height: ctx.height,
    },
    () => positionElements(link, node, label)
  );

  attachDrag(node);
  attachNodeTooltip(node, ctx.tooltip, ctx, graph.links);
  attachLinkTooltip(link, ctx.tooltip, ctx, graph.links);
  attachHover(ctx.svg, node, link, label, graph.links);

  node.on("click", (event, d) => {
    state.selectedNode = d;
    if (event.shiftKey) {
      state.focusNodeId = d.id;
      render(ctx);
      return;
    }
    updateSelection(ctx, d);
  });

  if (state.focusNodeId != null) {
    highlightFocus(link, node, label, graph.links, state.focusNodeId);
  }

  if (state.selectedNode) {
    const still = graph.nodes.find((n) => n.id === state.selectedNode.id);
    state.selectedNode = still || state.selectedNode;
    updateSelection(ctx, state.selectedNode);
  } else {
    highlightSelection(ctx.gZoom, null, state.focusNodeId, linkOpacity);
  }
}
