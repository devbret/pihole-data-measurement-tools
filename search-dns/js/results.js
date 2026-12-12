import { PAGE_SIZE, SORTS } from "./config.js";
import { outcomeStrip } from "./charts.js";
import { escapeHtml, fmt, formatDate, formatDateTime, share } from "./format.js";

const COLUMNS = [
  { key: "name", label: "Domain" },
  { key: "count", label: "Queries", num: true },
  { key: "blocked", label: "Blocked", num: true },
  { key: "cached", label: "Cached", num: true },
  { key: null, label: "Outcome mix" },
  { key: "clients", label: "Clients", num: true },
  { key: null, label: "Top type" },
  { key: "reply", label: "Upstream", num: true },
  { key: "days", label: "Active days", num: true },
  { key: "first", label: "First seen" },
  { key: "last", label: "Last seen" },
];

function header(state) {
  return `<tr>${COLUMNS.map((c) => {
    if (!c.key) return `<th scope="col">${c.label}</th>`;
    const active = state.sort === c.key;
    const aria = active ? ` aria-sort="${state.dir === "asc" ? "ascending" : "descending"}"` : "";
    const arrow = active ? (state.dir === "asc" ? "↑" : "↓") : "";
    return `<th scope="col"${aria} class="${c.num ? "num" : ""}"><button type="button" class="sort-button${active ? " is-active" : ""}" data-sort="${c.key}">${c.label}<span class="sort-arrow">${arrow}</span></button></th>`;
  }).join("")}</tr>`;
}

function pctCell(value, color) {
  if (value === 0) return `<td class="num muted">0%</td>`;
  return `<td class="num"><span class="pct-cell"><span class="pct-dot" style="background:${color};opacity:${0.35 + Math.min(1, value / 100) * 0.65}"></span>${fmt.pct(value)}</span></td>`;
}

function row(r, ctx) {
  const { data, query, max, scopeTotal, selected } = ctx;
  const typeLabel = r.topType == null ? "–" : data.types[r.topType];
  const typeCount = Object.keys(r.types).length;
  const sub = r.base !== r.name ? `<span class="domain-sub">${escapeHtml(r.base)}</span>` : "";
  return `<tr class="result-row${selected === r.name ? " is-selected" : ""}" data-domain="${escapeHtml(r.name)}" tabindex="0">
    <th scope="row" class="domain-cell" title="${escapeHtml(r.name)}"><span class="domain-text">${query.highlight(r.name)}</span>${sub}</th>
    <td class="num count-cell"><div class="count-wrap"><span>${fmt.int(r.count)}</span><span class="inline-bar"><span style="width:${(r.count / max) * 100}%"></span></span></div><div class="cell-sub">${fmt.pct(share(r.count, scopeTotal))} of traffic</div></td>
    ${pctCell(r.blockedPct, "var(--s3)")}
    ${pctCell(r.cachedPct, "var(--s1)")}
    <td class="mix-cell">${outcomeStrip(r.outcomes)}</td>
    <td class="num">${r.clientCount}</td>
    <td><span class="badge">${escapeHtml(typeLabel)}</span>${typeCount > 1 ? ` <span class="muted">+${typeCount - 1}</span>` : ""}</td>
    <td class="num">${r.avgReply == null ? '<span class="muted">–</span>' : fmt.ms(r.avgReply)}</td>
    <td class="num">${r.activeDays}</td>
    <td title="${formatDateTime(r.first)}">${formatDate(r.first)}</td>
    <td title="${formatDateTime(r.last)}">${formatDate(r.last)}</td>
  </tr>`;
}

export function renderResults(el, pagerEl, result, state, ctx) {
  const { rows } = result;
  if (!rows.length) {
    el.innerHTML = `<div class="empty-state"><h3>No domains match</h3><p class="muted">Try a shorter term, a different match mode, or clear the filters.</p></div>`;
    pagerEl.innerHTML = "";
    return 1;
  }

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = Math.min(state.page, pages);
  const start = (page - 1) * PAGE_SIZE;
  const slice = rows.slice(start, start + PAGE_SIZE);
  const max = d3.max(rows, (r) => r.count) || 1;

  el.innerHTML = `<table class="data-table results-table"><thead>${header(state)}</thead><tbody>${slice
    .map((r) => row(r, { ...ctx, max, scopeTotal: result.scopeTotal }))
    .join("")}</tbody></table>`;

  const sortLabel = SORTS.find((s) => s.key === state.sort)?.label.toLowerCase();
  pagerEl.innerHTML = `
    <span class="muted">Showing ${fmt.int(start + 1)}–${fmt.int(start + slice.length)} of ${fmt.int(rows.length)} domains, sorted by ${sortLabel}</span>
    <span class="pager-buttons">
      <button type="button" class="ghost-button" data-page="1" ${page === 1 ? "disabled" : ""} aria-label="First page">«</button>
      <button type="button" class="ghost-button" data-page="${page - 1}" ${page === 1 ? "disabled" : ""}>Previous</button>
      <span class="pager-label">Page ${page} of ${pages}</span>
      <button type="button" class="ghost-button" data-page="${page + 1}" ${page === pages ? "disabled" : ""}>Next</button>
      <button type="button" class="ghost-button" data-page="${pages}" ${page === pages ? "disabled" : ""} aria-label="Last page">»</button>
    </span>`;
  return page;
}
