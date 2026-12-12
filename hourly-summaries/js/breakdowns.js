import { escapeHtml, fmt, share } from "./format.js";

const PANELS = [
  { key: "top_domains", title: "Most queried domains" },
  { key: "top_blocked_domains", title: "Most blocked domains" },
  { key: "top_clients", title: "Busiest clients" },
  { key: "query_types", title: "Query types" },
  { key: "reply_types", title: "Reply types" },
];

function list(entries, total) {
  if (!entries || !entries.length) return `<p class="muted">Nothing recorded.</p>`;
  const max = entries[0][1];
  return `<ol class="domain-list">${entries
    .map(
      ([name, count]) => `<li>
        <div class="domain-row"><span class="domain-name" title="${escapeHtml(name)}">${escapeHtml(name)}</span><span class="domain-count">${fmt.int(count)}<span class="muted"> · ${fmt.pct(share(count, total))}</span></span></div>
        <div class="domain-bar"><span style="width:${(count / max) * 100}%"></span></div>
      </li>`,
    )
    .join("")}</ol>`;
}

export function renderBreakdowns(el, meta) {
  el.innerHTML = PANELS.map(
    (p) => `<section class="card"><h2>${p.title}</h2><p class="muted small">Share of all ${fmt.int(meta.total)} queries</p>${list(meta[p.key], meta.total)}</section>`,
  ).join("");
}
