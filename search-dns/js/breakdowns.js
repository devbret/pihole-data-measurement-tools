import { BREAKDOWN_LIMIT, OUTCOMES } from "./config.js";
import { escapeHtml, fmt, share } from "./format.js";

export function barList(items, total, { limit = BREAKDOWN_LIMIT, empty = "Nothing to show" } = {}) {
  if (!items.length) return `<p class="muted empty-note">${empty}</p>`;
  const shown = items.slice(0, limit);
  const rest = items.slice(limit);
  const max = d3.max(shown, (d) => d.value) || 1;
  const restTotal = d3.sum(rest, (d) => d.value);
  const rows = shown.map((d) => {
    const label = d.color ? `<span class="swatch" style="background:${d.color}"></span>${escapeHtml(d.label)}` : escapeHtml(d.label);
    const name = d.action
      ? `<button type="button" class="link-button" data-action="${d.action}" data-value="${escapeHtml(d.actionValue)}" title="${escapeHtml(d.actionTitle || "")}">${label}</button>`
      : `<span>${label}</span>`;
    return `<li>
      <div class="bar-row"><span class="bar-name">${name}</span><span class="bar-count">${fmt.int(d.value)} <span class="muted">${fmt.pct(share(d.value, total))}</span></span></div>
      <div class="bar-track"><span style="width:${(d.value / max) * 100}%${d.color ? `;background:${d.color}` : ""}"></span></div>
      ${d.sub ? `<div class="bar-sub muted">${d.sub}</div>` : ""}
    </li>`;
  });
  const more = rest.length ? `<li class="bar-more muted">+ ${fmt.int(rest.length)} more · ${fmt.int(restTotal)} queries</li>` : "";
  return `<ol class="bar-list">${rows.join("")}${more}</ol>`;
}

function countsToItems(counts, labels) {
  return Object.entries(counts)
    .map(([k, v]) => ({ label: labels[+k] ?? `#${k}`, value: v, key: +k }))
    .filter((d) => d.value > 0)
    .sort((a, b) => b.value - a.value);
}

export function outcomeItems(outcomes) {
  return OUTCOMES.map((o, k) => ({ label: o.label, value: outcomes[k], color: o.color })).filter((d) => d.value > 0);
}

export function typeItems(types, data) {
  return countsToItems(types, data.types);
}

export function replyItems(replies, data) {
  return countsToItems(replies, data.replyTypes);
}

export function upstreamItems(upstreams, data) {
  return countsToItems(upstreams, data.upstreams);
}

export function clientItems(clients, data, { action = true } = {}) {
  return countsToItems(clients, data.clients).map((d) => ({
    ...d,
    action: action ? "client" : null,
    actionValue: String(d.key),
    actionTitle: `Only show queries from ${d.label}`,
  }));
}

export function baseItems(bases, { limit } = {}) {
  return bases.slice(0, limit ?? bases.length).map(([name, value]) => ({
    label: name,
    value,
    action: "suffix",
    actionValue: name,
    actionTitle: `Search ${name} and its subdomains`,
  }));
}

export function renderBreakdowns(el, result, data) {
  const { totals } = result;
  const cards = [
    { title: "Outcome", note: "How Pi-hole answered the matching queries.", body: barList(outcomeItems(totals.outcomes), totals.count) },
    { title: "Query types", note: "Record types requested.", body: barList(typeItems(totals.types, data), totals.count) },
    { title: "Reply types", note: "What came back to the client.", body: barList(replyItems(totals.replies, data), totals.count) },
    { title: "Clients", note: "Devices that asked. Click one to filter by it.", body: barList(clientItems(totals.clients, data), totals.count) },
    { title: "Parent domains", note: "Grouped by registrable domain. Click one to drill in.", body: barList(baseItems(totals.bases), totals.count) },
    {
      title: "Top-level domains",
      note: "Share of matching queries per TLD.",
      body: barList(totals.tlds.map(([label, value]) => ({ label: `.${label}`, value, action: "suffix", actionValue: label, actionTitle: `Search every .${label} domain` })), totals.count),
    },
  ];
  const upstream = upstreamItems(totals.upstreams, data);
  if (upstream.length) cards.push({ title: "Upstream servers", note: "Where forwarded queries were resolved.", body: barList(upstream, d3.sum(upstream, (d) => d.value)) });

  el.innerHTML = cards
    .map((c) => `<section class="card breakdown"><h2>${c.title}</h2><p class="muted card-note">${c.note}</p>${c.body}</section>`)
    .join("");
}
