import { ALL_CLIENTS } from "./config.js";
import { els } from "./dom.js";
import { exportPNG } from "./export-png.js";
import { render } from "./render.js";
import { clearSelection } from "./selection.js";
import { state } from "./state.js";
import { centerOnNode, resetView } from "./zoom.js";

export function bindActions(ctx) {
  els.resetView.addEventListener("click", () => {
    resetView(ctx.svg, ctx.zoom);
  });
  els.reheat.addEventListener("click", () => {
    if (state.sim) state.sim.alpha(0.9).restart();
  });

  els.clearFocusBtn.addEventListener("click", () => {
    state.focusNodeId = null;
    render(ctx);
  });
  els.clearSearchBtn.addEventListener("click", () => {
    els.searchDomain.value = "";
    render(ctx);
  });

  els.activeFilters.addEventListener("click", (e) => {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    const k = chip.dataset.k;
    if (k === "client") els.clientSelect.value = ALL_CLIENTS;
    if (k === "search") els.searchDomain.value = "";
    if (k === "focus") state.focusNodeId = null;
    if (k === "minEdge") {
      els.minEdge.value = 1;
      els.minEdgeVal.textContent = "1";
    }
    render(ctx);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      state.focusNodeId = null;
      els.searchDomain.value = "";
      clearSelection(ctx);
      render(ctx);
    }
  });

  els.backToOverview.addEventListener("click", () => clearSelection(ctx));

  els.focusBtn.addEventListener("click", () => {
    if (!state.selectedNode) return;
    state.focusNodeId = state.selectedNode.id;
    render(ctx);
  });

  els.centerNodeBtn.addEventListener("click", () => {
    const n = state.selectedNode;
    if (!n || n.x == null) return;
    centerOnNode(ctx.svg, ctx.zoom, n, ctx.width, ctx.height);
  });

  els.searchNodeBtn.addEventListener("click", () => {
    if (!state.selectedNode) return;
    els.searchDomain.value = state.selectedNode.domain;
    render(ctx);
  });

  els.exportPNG.addEventListener("click", () => {
    exportPNG(ctx.svg, ctx.width, ctx.height);
  });
}
