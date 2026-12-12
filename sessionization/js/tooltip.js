import { esc, fmtInt, fmtPct } from "./format.js";
import { balanceLabel } from "./stats.js";

function place(tooltip, event, container) {
  const [x, y] = d3.pointer(event, container);
  const node = tooltip.node();
  const w = node.offsetWidth;
  const h = node.offsetHeight;
  const left = x + 14 + w > container.clientWidth ? x - w - 14 : x + 14;
  const top = Math.max(8, Math.min(y - 10, container.clientHeight - h - 8));
  tooltip.style("left", `${left}px`).style("top", `${top}px`);
}

function nodeHtml(d, ctx, topNext) {
  const sessions = ctx.domainToSessions.get(d.domain)?.length || 0;
  const share = d.count / Math.max(1, ctx.nodeIndex.totalQueries);
  const rank = ctx.nodeIndex.rank.get(d.id);
  const next = topNext.get(d.id);
  const nextHtml = next
    ? `<div class="tt-next">most often next: <span class="mono">${esc(next.target.domain)}</span> <b>${fmtPct(
        next.value / Math.max(1, d.out),
        0
      )}</b></div>`
    : "";
  return `
    <div class="t1 mono">${esc(d.domain)}</div>
    <div class="tt-role"><span class="role-dot" style="background:${ctx.color(d.balance)}"></span>${esc(
      balanceLabel(d.balance)
    )}</div>
    <div class="tt-grid">
      <span>Queries</span><b>${fmtInt(d.count)}</b>
      <span>Rank</span><b>#${rank} · ${fmtPct(share, 2)}</b>
      <span>Sessions</span><b>${fmtInt(sessions)}</b>
      <span>In / out</span><b>${fmtInt(d.in)} / ${fmtInt(d.out)}</b>
      <span>Balance</span><b>${d.balance > 0 ? "+" : ""}${fmtPct(d.balance, 0)}</b>
    </div>
    ${nextHtml}
    <div class="tt-foot">click to inspect · shift+click to focus</div>`;
}

function linkHtml(l, reverse) {
  const pOut = l.value / Math.max(1, l.source.out);
  const pIn = l.value / Math.max(1, l.target.in);
  return `
    <div class="t1 mono">${esc(l.source.domain)}</div>
    <div class="tt-arrow">↓ ${fmtInt(l.value)} transition${l.value === 1 ? "" : "s"}</div>
    <div class="t1 mono">${esc(l.target.domain)}</div>
    <div class="tt-grid">
      <span>P(next)</span><b>${fmtPct(pOut)}</b>
      <span>P(prev)</span><b>${fmtPct(pIn)}</b>
      <span>Reverse</span><b>${reverse ? fmtInt(reverse.value) : "none"}</b>
    </div>`;
}

export function attachNodeTooltip(node, tooltip, ctx, links) {
  const topNext = new Map();
  links.forEach((l) => {
    const cur = topNext.get(l.source.id);
    if (!cur || l.value > cur.value) topNext.set(l.source.id, l);
  });

  node
    .on("mouseover.tt", (event, d) => {
      tooltip.style("opacity", 1).html(nodeHtml(d, ctx, topNext));
      place(tooltip, event, ctx.chartEl);
    })
    .on("mousemove.tt", (event) => place(tooltip, event, ctx.chartEl))
    .on("mouseout.tt", () => tooltip.style("opacity", 0));
}

export function attachLinkTooltip(link, tooltip, ctx, links) {
  const byPair = new Map(links.map((l) => [`${l.source.id}>${l.target.id}`, l]));
  link
    .on("mouseover.tt", (event, l) => {
      tooltip.style("opacity", 1).html(linkHtml(l, byPair.get(`${l.target.id}>${l.source.id}`)));
      place(tooltip, event, ctx.chartEl);
      d3.select(event.currentTarget).classed("hot", true).attr("marker-end", "url(#arrow-hot)");
    })
    .on("mousemove.tt", (event) => place(tooltip, event, ctx.chartEl))
    .on("mouseout.tt", (event) => {
      tooltip.style("opacity", 0);
      d3.select(event.currentTarget).classed("hot", false).attr("marker-end", "url(#arrow)");
    });
}
