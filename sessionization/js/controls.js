import { els } from "./dom.js";
import { render } from "./render.js";

export function populateClientSelect(clients, sessions) {
  const counts = d3.rollup(sessions, (v) => v.length, (s) => s.client);
  els.clientSelect.options[0].textContent = `All clients (${sessions.length} sessions)`;
  clients.forEach((c) => {
    const o = document.createElement("option");
    o.value = c;
    o.textContent = `${c} (${counts.get(c) || 0})`;
    els.clientSelect.appendChild(o);
  });
}

export function populateDomainOptions(transitions, limit = 400) {
  const frag = document.createDocumentFragment();
  [...transitions.nodes]
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
    .forEach((n) => {
      const o = document.createElement("option");
      o.value = n.domain;
      frag.appendChild(o);
    });
  els.domainOptions.appendChild(frag);
}

export function syncLabels() {
  els.minEdgeVal.textContent = els.minEdge.value;
  els.maxNodesVal.textContent = els.maxNodes.value;
  els.strengthVal.textContent = els.strength.value;
  els.linkDistVal.textContent = els.linkDist.value;
  els.linkOpacityVal.textContent = els.linkOpacity.value;
}

export function bindControls(ctx) {
  let pending = null;
  const schedule = () => {
    syncLabels();
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(() => render(ctx));
  };
  [
    els.searchDomain,
    els.clientSelect,
    els.minEdge,
    els.maxNodes,
    els.strength,
    els.linkDist,
    els.labelMode,
    els.linkOpacity,
  ].forEach((el) => {
    el.addEventListener("input", schedule);
    el.addEventListener("change", schedule);
  });
}
