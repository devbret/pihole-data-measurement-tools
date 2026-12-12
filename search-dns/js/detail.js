import { barList, clientItems, outcomeItems, replyItems, typeItems, upstreamItems } from "./breakdowns.js";
import { outcomeLegend, renderHours, renderTimeline } from "./charts.js";
import { escapeHtml, fmt, formatDateTime, hourLabel, relativeTo, share } from "./format.js";

function stat(label, value, sub) {
  return `<div class="mini-stat"><div class="tile-label">${label}</div><div class="mini-stat-value">${value}</div>${sub ? `<div class="tile-sub">${sub}</div>` : ""}</div>`;
}

function intervalText(d) {
  if (d.count < 2) return "single query";
  const span = d.last - d.first;
  const every = span / (d.count - 1);
  if (every < 60) return `about every ${fmt.dec(every)} s`;
  if (every < 3600) return `about every ${fmt.dec(every / 60)} min`;
  if (every < 86400) return `about every ${fmt.dec(every / 3600)} h`;
  return `about every ${fmt.dec(every / 86400)} days`;
}

export function renderDetail(el, domain, data, state, tooltip) {
  const d = domain;
  const rank = data.domains.filter((x) => x.count > d.count).length + 1;
  const siblings = data.domains.filter((x) => x.base === d.base && x.name !== d.name).sort((a, b) => b.count - a.count);
  const peakHour = d3.maxIndex(d.hours);
  const clientNote =
    state.client !== "all"
      ? `<p class="notice">The results table is filtered to <strong>${escapeHtml(data.clients[+state.client])}</strong>. This panel shows every client; that one made ${fmt.int(d.clients[+state.client] || 0)} of these queries.</p>`
      : "";

  el.innerHTML = `
    <header class="drawer-head">
      <div class="drawer-title-wrap">
        <p class="eyebrow">Domain detail</p>
        <h2 class="drawer-title">${escapeHtml(d.name)}</h2>
        <p class="muted drawer-sub">Ranked #${fmt.int(rank)} of ${fmt.int(data.domains.length)} by queries · ${d.depth} labels · parent ${escapeHtml(d.base)}</p>
      </div>
      <button type="button" class="ghost-button icon-button" data-action="close" aria-label="Close domain detail">✕</button>
    </header>
    <div class="drawer-actions">
      <button type="button" class="ghost-button" data-action="suffix" data-value="${escapeHtml(d.name)}">Search subdomains</button>
      ${d.base !== d.name ? `<button type="button" class="ghost-button" data-action="suffix" data-value="${escapeHtml(d.base)}">Search ${escapeHtml(d.base)}</button>` : ""}
      <button type="button" class="ghost-button" data-action="copy" data-value="${escapeHtml(d.name)}">Copy name</button>
    </div>
    ${clientNote}
    <div class="mini-stats">
      ${stat("Queries", fmt.int(d.count), `${fmt.pct(share(d.count, data.meta.total))} of all traffic`)}
      ${stat("Blocked", fmt.pct(d.blockedPct), `${fmt.int(d.outcomes[2])} queries`)}
      ${stat("Cached", fmt.pct(d.cachedPct), `${fmt.int(d.outcomes[1])} forwarded`)}
      ${stat("Upstream reply", fmt.ms(d.avgReply), d.replyN ? `avg of ${fmt.int(d.replyN)}` : "never forwarded")}
      ${stat("Clients", fmt.int(d.clientCount), `${fmt.int(Object.keys(d.types).length)} query types`)}
      ${stat("Active days", `${d.activeDays} / ${data.dayDates.length}`, intervalText(d))}
    </div>
    <dl class="facts drawer-facts">
      <dt>First seen</dt><dd>${formatDateTime(d.first)}</dd>
      <dt>Last seen</dt><dd>${formatDateTime(d.last)} <span class="muted">· ${relativeTo(d.last, data.meta.last_timestamp)}</span></dd>
      <dt>Busiest hour</dt><dd>${hourLabel(peakHour)} <span class="muted">· ${fmt.pct(share(d.hours[peakHour], d.count))} of its queries</span></dd>
    </dl>
    <h4>Queries per day</h4>
    <div class="legend-row">${outcomeLegend(d.outcomes)}</div>
    <div class="chart" data-chart="timeline"></div>
    <h4>Hour of day</h4>
    <div class="chart" data-chart="hours"></div>
    <div class="drawer-grid">
      <div><h4>Outcome</h4>${barList(outcomeItems(d.outcomes), d.count)}</div>
      <div><h4>Clients</h4>${barList(clientItems(d.clients, data), d.count)}</div>
      <div><h4>Query types</h4>${barList(typeItems(d.types, data), d.count)}</div>
      <div><h4>Reply types</h4>${barList(replyItems(d.replies, data), d.count)}</div>
      ${Object.keys(d.upstreams).length ? `<div><h4>Upstream servers</h4>${barList(upstreamItems(d.upstreams, data), d3.sum(Object.values(d.upstreams)))}</div>` : ""}
      <div><h4>Related under ${escapeHtml(d.base)}</h4>${barList(
        siblings.map((s) => ({ label: s.name, value: s.count, action: "open", actionValue: s.name, actionTitle: `Open ${s.name}` })),
        d3.sum(siblings, (s) => s.count) + d.count,
        { empty: "No other domains share this parent." },
      )}</div>
    </div>`;

  renderTimeline(el.querySelector('[data-chart="timeline"]'), d.days, data.dayDates, tooltip, { height: 170, compact: true });
  renderHours(el.querySelector('[data-chart="hours"]'), d.hours, tooltip, { height: 140, compact: true });
}
