import { renderKpis } from "./charts.js";
import { ALL_CLIENTS } from "./config.js";
import { els } from "./dom.js";
import { esc, fmtCompact, fmtInt, fmtPct, truncate } from "./format.js";
import { transitionIndex } from "./stats.js";

const getId = (x) => (typeof x === "object" ? x.id : x);

function fact(label, node, value, extra = "") {
  if (!node) return "";
  return `
    <div class="fact" data-domain="${esc(node.domain)}" title="${esc(node.domain)}">
      <span class="fact-lab">${esc(label)}</span>
      <span class="fact-val mono">${esc(truncate(node.domain, 26))}</span>
      <span class="fact-num">${esc(value)}${extra}</span>
    </div>`;
}

export function renderViewStats(ctx, graph, { client, query, focusNodeId }, onPick) {
  els.viewScope.textContent = client === ALL_CLIENTS ? "All clients" : client;
  const idx = transitionIndex(ctx, client);
  const activeNodes = new Set();
  idx.links.forEach((l) => {
    activeNodes.add(getId(l.source));
    activeNodes.add(getId(l.target));
  });

  const n = graph?.nodes.length || 0;
  const links = graph?.links || [];
  const weight = d3.sum(links, (l) => l.value);
  const density = n > 1 ? links.length / (n * (n - 1)) : 0;
  const queriesShown = d3.sum(graph?.nodes || [], (d) => d.count);

  renderKpis(els.viewKpis, [
    { label: "Nodes", value: fmtInt(n), sub: `of ${fmtInt(activeNodes.size)}` },
    { label: "Links", value: fmtInt(links.length), sub: `of ${fmtInt(idx.links.length)}` },
    { label: "Flow", value: fmtCompact(weight), sub: fmtPct(weight / Math.max(1, idx.total), 0) + " of all", title: fmtInt(weight) },
    { label: "Density", value: fmtPct(density, 1), sub: "possible links" },
    { label: "Avg degree", value: n ? (links.length / n).toFixed(1) : "—", sub: "out-links/node" },
    {
      label: "Query share",
      value: fmtPct(queriesShown / Math.max(1, ctx.nodeIndex.totalQueries), 0),
      sub: "of all queries",
    },
  ]);

  if (!graph || !n) {
    els.viewFacts.innerHTML = `<div class="empty">Nothing in view.</div>`;
  } else {
    const hub = graph.nodes.reduce((a, b) => (b.degree > a.degree ? b : a));
    const busiest = graph.nodes.reduce((a, b) => (b.count > a.count ? b : a));
    const flowing = graph.nodes.filter((d) => d.in + d.out >= 5);
    const source = flowing.length ? flowing.reduce((a, b) => (b.balance > a.balance ? b : a)) : null;
    const sink = flowing.length ? flowing.reduce((a, b) => (b.balance < a.balance ? b : a)) : null;
    const strongest = links.reduce((a, b) => (b.value > a.value ? b : a), links[0]);
    const srcNode = strongest && (typeof strongest.source === "object" ? strongest.source : ctx.nodeIndex.byId.get(strongest.source));
    const tgtNode = strongest && (typeof strongest.target === "object" ? strongest.target : ctx.nodeIndex.byId.get(strongest.target));

    els.viewFacts.innerHTML = [
      fact("Busiest", busiest, fmtCompact(busiest.count), " q"),
      fact("Top hub", hub, fmtCompact(hub.degree), " flow"),
      source && source.balance > 0 ? fact("Top source", source, `+${fmtPct(source.balance, 0)}`) : "",
      sink && sink.balance < 0 ? fact("Top sink", sink, fmtPct(sink.balance, 0)) : "",
      srcNode && tgtNode
        ? `<div class="fact" data-domain="${esc(srcNode.domain)}" title="${esc(srcNode.domain)} → ${esc(tgtNode.domain)}">
            <span class="fact-lab">Strongest link</span>
            <span class="fact-val mono">${esc(truncate(srcNode.domain, 12))} → ${esc(truncate(tgtNode.domain, 12))}</span>
            <span class="fact-num">${fmtInt(strongest.value)}×</span>
          </div>`
        : "",
    ].join("");
    els.viewFacts.querySelectorAll(".fact").forEach((f) => f.addEventListener("click", () => onPick(f.dataset.domain)));
  }

  const chips = [];
  if (client !== ALL_CLIENTS) chips.push(["client", `Client: ${client}`]);
  if (query) chips.push(["search", `Search: “${query}”`]);
  if (focusNodeId != null) chips.push(["focus", `Focus: ${ctx.nodeIndex.byId.get(focusNodeId)?.domain ?? focusNodeId}`]);
  if (+els.minEdge.value > 1) chips.push(["minEdge", `Edges ≥ ${els.minEdge.value}`]);
  els.activeFilters.innerHTML = chips
    .map(([k, t]) => `<button class="chip removable" data-k="${k}" title="Remove filter">${esc(t)} <span>×</span></button>`)
    .join("");
  return els.activeFilters;
}
