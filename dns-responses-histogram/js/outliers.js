import { SOURCE_BY_KEY, seriesColor } from "./config.js";
import { duration, escapeHtml, fmt, formatDateTime } from "./format.js";

export function renderSlowDomains(el, noteEl, data) {
  const rows = data.slow_domains;
  noteEl.textContent = `Upstream-answered domains with at least ${data.meta.slow_domain_min_queries} queries, ranked by 90th percentile reply time.`;
  if (!rows.length) {
    el.innerHTML = `<p class="muted">Not enough upstream traffic to rank domains.</p>`;
    return;
  }
  const max = d3.max(rows, (r) => r.p90) || 1;
  el.innerHTML = `<table class="data-table compact">
    <thead><tr><th scope="col">Domain</th><th scope="col" class="num">Queries</th><th scope="col" class="num">Median</th><th scope="col">p90</th><th scope="col" class="num">Max</th></tr></thead>
    <tbody>${rows
      .map(
        (r) => `<tr>
          <th scope="row" class="name-cell" title="${escapeHtml(r.key)}">${escapeHtml(r.key)}</th>
          <td class="num">${fmt.int(r.count)}</td>
          <td class="num">${duration(r.p50)}</td>
          <td class="bar-col"><div class="avg-wrap"><span class="num">${duration(r.p90)}</span><span class="inline-bar"><span style="width:${(r.p90 / max) * 100}%"></span></span></div></td>
          <td class="num">${duration(r.max)}</td>
        </tr>`,
      )
      .join("")}</tbody></table>`;
}

export function renderSlowestQueries(el, data) {
  const rows = data.slowest_queries;
  if (!rows.length) {
    el.innerHTML = `<p class="muted">No timed queries.</p>`;
    return;
  }
  el.innerHTML = `<table class="data-table compact">
    <thead><tr><th scope="col">When</th><th scope="col">Domain</th><th scope="col">Client</th><th scope="col">Answered by</th><th scope="col" class="num">Reply</th></tr></thead>
    <tbody>${rows
      .map((r) => {
        const src = SOURCE_BY_KEY[r.source];
        const via = r.upstream ? `${escapeHtml(r.status)} · ${escapeHtml(r.upstream)}` : escapeHtml(r.status);
        return `<tr>
          <td>${formatDateTime(r.timestamp)}</td>
          <th scope="row" class="name-cell" title="${escapeHtml(r.domain)}">${escapeHtml(r.domain || "–")}</th>
          <td>${escapeHtml(r.client || "–")}</td>
          <td><span class="key" title="${src ? src.description : ""}"><span class="key-dot" style="background:${seriesColor(r.source)}"></span>${via}</span></td>
          <td class="num">${duration(r.ms)}</td>
        </tr>`;
      })
      .join("")}</tbody></table>`;
}
