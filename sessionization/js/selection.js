import { renderBarList, renderColumns, renderKpis } from "./charts.js";
import { ALL_CLIENTS } from "./config.js";
import { els } from "./dom.js";
import { fmtDuration, fmtHour, fmtInt, fmtNum, fmtPct } from "./format.js";
import { highlightSelection } from "./highlight.js";
import { topNeighbors } from "./neighbors.js";
import { renderOverview } from "./overview.js";
import { findSessions, renderSessionCards, scoreSessions } from "./sessions-list.js";
import { renderSparkline } from "./sparkline.js";
import { balanceLabel, domainProfile, positionLabel, transitionIndex } from "./stats.js";
import { state } from "./state.js";
import { centerOnNode } from "./zoom.js";

export function selectDomain(ctx, domain, { center = true } = {}) {
  const raw = ctx.nodeIndex.byDomain.get(domain);
  if (!raw) return;
  const live = state.graph?.nodes.find((n) => n.id === raw.id);
  state.selectedNode = live || raw;
  updateSelection(ctx, state.selectedNode);
  if (center && live && live.x != null) {
    centerOnNode(ctx.svg, ctx.zoom, live, ctx.width, ctx.height);
  }
}

export function updateSelection(ctx, d) {
  if (!d) return;
  const graph = state.graph;
  const domain = d.domain;
  const client = els.clientSelect.value;
  const idx = transitionIndex(ctx, client);
  const visibleIds = new Set(graph ? graph.nodes.map((n) => n.id) : []);
  const isVisible = visibleIds.has(d.id);

  els.overview.hidden = true;
  els.selWrap.hidden = false;

  const rank = ctx.nodeIndex.rank.get(d.id);
  const share = d.count / Math.max(1, ctx.nodeIndex.totalQueries);
  els.selDomain.textContent = domain;
  els.selDomain.title = domain;
  els.selRank.textContent = `#${rank} of ${ctx.nodeIndex.rank.size}`;
  els.selShareBar.style.width = `${Math.max(1, Math.min(100, (share / ctx.nodeIndex.maxShare) * 100))}%`;
  els.selShareText.innerHTML = `<b>${fmtInt(d.count)}</b> queries · <b>${fmtPct(share, 2)}</b> of all queries${
    isVisible ? "" : ` · <span class="warn">hidden by current filters</span>`
  }`;

  const totalIn = idx.inTotal.get(d.id) || 0;
  const totalOut = idx.outTotal.get(d.id) || 0;
  const balance = (totalOut - totalIn) / Math.max(1, totalIn + totalOut);
  const inDeg = idx.inn.get(d.id)?.size || 0;
  const outDeg = idx.out.get(d.id)?.size || 0;

  const sList = findSessions(ctx.domainToSessions, domain, client);
  const profile = domainProfile(domain, sList);
  const role = balanceLabel(balance);
  els.selRole.innerHTML = `<span class="role-dot" style="background:${ctx.color(balance)}"></span>${role} · ${positionLabel(
    profile.avgPosition
  )}`;

  renderKpis(els.selKpis, [
    { label: "Sessions", value: fmtInt(profile.sessions), sub: `${fmtNum(profile.perSession)} visits each` },
    { label: "Median session", value: fmtDuration(profile.medianDuration), sub: "when present" },
    { label: "Clients", value: fmtInt(profile.clients.length), sub: client === ALL_CLIENTS ? "querying it" : "in filter" },
    {
      label: "Inbound",
      value: fmtInt(totalIn),
      sub: `${inDeg} source${inDeg === 1 ? "" : "s"}${isVisible ? ` · ${fmtInt(d.in)} shown` : ""}`,
    },
    {
      label: "Outbound",
      value: fmtInt(totalOut),
      sub: `${outDeg} target${outDeg === 1 ? "" : "s"}${isVisible ? ` · ${fmtInt(d.out)} shown` : ""}`,
    },
    { label: "Balance", value: `${balance > 0 ? "+" : ""}${fmtPct(balance, 0)}`, sub: "out − in" },
    { label: "Opens session", value: fmtPct(profile.entryRate, 0), sub: `${profile.entries} times` },
    { label: "Closes session", value: fmtPct(profile.exitRate, 0), sub: `${profile.exits} times` },
    {
      label: "Avg position",
      value: profile.avgPosition == null ? "—" : fmtPct(profile.avgPosition, 0),
      sub: "0% start · 100% end",
    },
  ]);

  const { predTop, succTop } = topNeighbors(idx, d.id);
  const neighborItems = (rows, total, dir) =>
    rows.map(([id, value]) => {
      const name = ctx.nodeIndex.byId.get(id)?.domain ?? String(id);
      const p = value / Math.max(1, total);
      return {
        key: name,
        label: name,
        value,
        display: fmtInt(value),
        sub: fmtPct(p, 0),
        dim: !visibleIds.has(id),
        title:
          dir === "in"
            ? `${name} → ${domain}\n${value} times · ${fmtPct(p)} of arrivals${visibleIds.has(id) ? "" : "\n(not in current view)"}`
            : `${domain} → ${name}\n${value} times · ${fmtPct(p)} of departures${visibleIds.has(id) ? "" : "\n(not in current view)"}`,
      };
    });
  renderBarList(els.predList, neighborItems(predTop, totalIn, "in"), {
    emptyText: "Nothing leads here in this scope.",
    color: "linear-gradient(90deg, #fb923c, #fbbf24)",
    onClick: (dom) => selectDomain(ctx, dom),
  });
  renderBarList(els.succList, neighborItems(succTop, totalOut, "out"), {
    emptyText: "Nothing follows this in this scope.",
    color: "linear-gradient(90deg, #a78bfa, #7dd3fc)",
    onClick: (dom) => selectDomain(ctx, dom),
  });

  const scored = scoreSessions(sList, domain);
  renderSessionCards(els.sessionsList, els.sessionLimitLabel, els.sessionTotal, scored, domain, (dom) =>
    selectDomain(ctx, dom)
  );

  renderSparkline(els.sparkline, els.sparkCaption, sList);

  const peakHour = profile.hours.reduce((a, b) => (b.value > a.value ? b : a), profile.hours[0]);
  renderColumns(els.selHours, profile.hours, {
    height: 64,
    tickEvery: 6,
    tickFormat: (h) => `${h.hour}h`,
    highlight: (h) => peakHour.value > 0 && h.key === peakHour.key,
    titleFormat: (h) => `${fmtHour(h.hour)}: ${h.value} sessions`,
  });
  renderBarList(
    els.selClients,
    profile.clients.slice(0, 6).map((c) => ({
      key: c.client,
      label: c.client,
      value: c.value,
      display: fmtInt(c.value),
      sub: fmtPct(c.value / Math.max(1, profile.sessions), 0),
    })),
    { emptyText: "No sessions." }
  );

  highlightSelection(ctx.gZoom, d.id, state.focusNodeId, +els.linkOpacity.value);
}

export function clearSelection(ctx) {
  state.selectedNode = null;
  els.selWrap.hidden = true;
  els.overview.hidden = false;
  if (ctx) {
    highlightSelection(ctx.gZoom, null, state.focusNodeId, +els.linkOpacity.value);
    renderOverview(ctx, ctx.setClient);
  }
}
