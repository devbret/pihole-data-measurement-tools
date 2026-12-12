import { DETAIL_LIST_LIMIT, OUTCOMES } from "./config.js";
import { escapeHtml, formatAgo, formatCount, formatDateTime, formatDuration, formatShare, plural } from "./format.js";

function barList(entries, total, { clickable = false, empty = "None" } = {}) {
  if (!entries.length) return `<p class="details-empty">${empty}</p>`;
  const max = d3.max(entries, (e) => e.value) || 1;
  return `<ul class="bar-list">${entries
    .map(
      (e) => `
      <li${clickable ? ` class="is-link" data-id="${escapeHtml(e.id)}" tabindex="0"` : ""}>
        <span class="bar-label" title="${escapeHtml(e.title || e.label)}">${escapeHtml(e.label)}</span>
        <span class="bar-track"><span class="bar-fill" style="width:${(e.value / max) * 100}%"></span></span>
        <span class="bar-value">${formatCount(e.value)}<small>${formatShare(e.value / total)}</small></span>
      </li>`
    )
    .join("")}</ul>`;
}

function outcomeBar(node) {
  const s = node.stats;
  const segments = OUTCOMES.map((o, i) => ({ ...o, value: s.outcomes[i] })).filter((o) => o.value > 0);
  return `
    <div class="outcome-bar" role="img" aria-label="Outcome breakdown">
      ${segments.map((o) => `<span style="flex:${o.value};background:${o.color}" title="${o.label}: ${formatCount(o.value)}"></span>`).join("")}
    </div>
    <ul class="outcome-legend">
      ${OUTCOMES.map(
        (o, i) => `<li><i class="key" style="background:${o.color}"></i>${o.label}<b>${formatShare(s.outcomes[i] / s.n)}</b><small>${formatCount(s.outcomes[i])}</small></li>`
      ).join("")}
    </ul>`;
}

function entriesOf(record, limit) {
  const items = Object.entries(record).map(([label, value]) => ({ label, value }));
  if (items.length <= limit) return items;
  const head = items.slice(0, limit - 1);
  const rest = items.slice(limit - 1).reduce((a, e) => a + e.value, 0);
  return [...head, { label: `${items.length - limit + 1} others`, value: rest }];
}

function crumbs(node) {
  return node
    .ancestors()
    .reverse()
    .map((a, i, all) =>
      i === all.length - 1
        ? `<span aria-current="true">${escapeHtml(a.name)}</span>`
        : `<button type="button" class="crumb" data-id="${escapeHtml(a.id)}">${escapeHtml(a.name)}</button>`
    )
    .join(`<span class="crumb-sep">›</span>`);
}

export function renderDetails(element, node, model, onSelect) {
  const s = node.stats;
  const childEntries = (node.allChildren || []).slice(0, DETAIL_LIST_LIMIT).map((c) => ({ id: c.id, label: c.name, title: c.id, value: c.n }));
  const moreChildren = node.allChildren && node.allChildren.length > DETAIL_LIST_LIMIT ? node.allChildren.length - DETAIL_LIST_LIMIT : 0;
  const clientEntries = s.topClients.slice(0, DETAIL_LIST_LIMIT).map(([label, value]) => ({ label, value }));
  const directNote = node.own
    ? `Queried directly ${plural(node.own, "time")}`
    : "Never queried directly, only through its subdomains";
  const beneath = node.hosts - (node.own ? 1 : 0);

  element.innerHTML = `
    <nav class="crumbs" aria-label="Path">${crumbs(node)}</nav>
    <h2>${escapeHtml(node.id)}</h2>
    <p class="details-sub">${directNote}${beneath ? ` · ${plural(beneath, "hostname")} beneath` : ""}</p>
    <dl class="details-grid">
      <div><dt>Queries</dt><dd>${formatCount(node.n)}</dd></div>
      <div><dt>Share of ${escapeHtml(model.root.id)}</dt><dd>${formatShare(node.share)}</dd></div>
      <div><dt>Share of parent</dt><dd>${node.parent ? formatShare(node.parentShare) : "—"}</dd></div>
      <div><dt>Clients</dt><dd>${formatCount(node.clients)}</dd></div>
      <div><dt>Upstream median</dt><dd>${formatDuration(node.median)}</dd></div>
      <div><dt>Upstream p95</dt><dd>${formatDuration(node.p95)}</dd></div>
      <div><dt>Active days</dt><dd>${formatCount(node.activeDays)}<small> of ${formatCount(model.days.length)}</small></dd></div>
      <div><dt>Per active day</dt><dd>${node.activeDays ? formatCount(Math.round(node.n / node.activeDays)) : "—"}</dd></div>
      <div><dt>First seen</dt><dd class="is-small">${formatDateTime(node.first)}</dd></div>
      <div><dt>Last seen</dt><dd class="is-small" title="${formatAgo(node.last, model.lastTimestamp)}">${formatDateTime(node.last)}</dd></div>
    </dl>
    <h3>Outcomes</h3>
    ${outcomeBar(node)}
    ${
      node.allChildren
        ? `<h3>Largest subdomains <small>${plural(node.allChildren.length, "direct child", "direct children")}</small></h3>
           ${barList(childEntries, node.n, { clickable: true })}
           ${moreChildren ? `<p class="details-note">and ${plural(moreChildren, "more subdomain")}</p>` : ""}`
        : ""
    }
    <div class="details-columns">
      <div>
        <h3>Record types</h3>
        ${barList(entriesOf(s.types, 6), node.n)}
      </div>
      <div>
        <h3>Reply types</h3>
        ${barList(entriesOf(s.replies, 6), node.n)}
      </div>
    </div>
    <h3>Top clients <small>${plural(node.clients, "client")}</small></h3>
    ${barList(clientEntries, node.n)}
  `;

  element.querySelectorAll("[data-id]").forEach((el) => {
    const go = () => onSelect(el.dataset.id);
    el.addEventListener("click", go);
    el.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        go();
      }
    });
  });
}
