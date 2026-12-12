import { DAYS } from "./config.js";
import { escapeHtml, fmt, slotRange } from "./format.js";

export function cellFacts(cell, view) {
  const r = cell.record;
  const occ = view.data.occ[cell.day] || 0;
  if (!r) {
    return { count: 0, avg: 0, blocked: 0, blockedPct: null, clients: 0, domains: 0, reply: null, occ, top: [] };
  }
  return {
    count: r.count,
    avg: occ ? r.count / occ : 0,
    blocked: r.blocked,
    blockedPct: r.count ? (r.blocked / r.count) * 100 : null,
    clients: r.clients,
    domains: r.domains,
    reply: r.avg_reply_ms,
    occ,
    top: r.top_domains || [],
  };
}

export function cellTitle(cell, view) {
  return `${cell.day} · ${slotRange(cell.slot, view.res)}`;
}

export function factRows(f) {
  return [
    ["Queries", fmt.int(f.count)],
    ["Avg per day", `${fmt.dec(f.avg)} <span class="muted">over ${f.occ} ${f.occ === 1 ? "day" : "days"}</span>`],
    ["Blocked", f.blockedPct == null ? "–" : `${fmt.int(f.blocked)} <span class="muted">(${fmt.pct(f.blockedPct)})</span>`],
    ["Active clients", fmt.int(f.clients)],
    ["Unique domains", fmt.int(f.domains)],
    ["Avg reply", f.reply == null ? "–" : fmt.ms(f.reply)],
  ];
}

export function domainList(top, total, limit) {
  if (!top.length) return `<p class="muted">No queries recorded in this slot.</p>`;
  const max = top[0][1];
  return `<ol class="domain-list">${top
    .slice(0, limit)
    .map(
      ([name, count]) => `<li>
        <div class="domain-row"><span class="domain-name" title="${escapeHtml(name)}">${escapeHtml(name)}</span><span class="domain-count">${fmt.int(count)}<span class="muted"> · ${fmt.pct((count / total) * 100)}</span></span></div>
        <div class="domain-bar"><span style="width:${(count / max) * 100}%"></span></div>
      </li>`,
    )
    .join("")}</ol>`;
}

export function sameSlotAcrossDays(cell, view) {
  const block = view.data.resolutions[view.res];
  return DAYS.map((day) => {
    const record = block.cells.get(`${day}|${cell.slot}`) || null;
    const v = record ? view.metric.value(record, view.data.occ[day]) : view.metric.zeroWhenMissing ? 0 : null;
    return { day, value: v };
  });
}
