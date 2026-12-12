import { DAY_SHORT } from "./config.js";
import { escapeHtml } from "./format.js";
import { cellFacts, cellTitle, domainList, factRows, sameSlotAcrossDays } from "./describe.js";

function comparison(cell, view) {
  if (cell.value == null || !view.mean) return "";
  const ratio = cell.value / view.mean;
  const diff = (ratio - 1) * 100;
  const word = diff >= 0 ? "above" : "below";
  return `<p class="detail-compare">${Math.abs(diff).toFixed(0)}% ${word} the average slot (${view.metric.format(view.mean)})</p>`;
}

function acrossDays(cell, view) {
  const rows = sameSlotAcrossDays(cell, view);
  const max = Math.max(...rows.map((r) => r.value || 0), 0) || 1;
  return `<div class="mini-bars" role="list">${rows
    .map(
      (r, i) => `<div class="mini-bar${r.day === cell.day ? " is-current" : ""}" role="listitem" title="${r.day}: ${r.value == null ? "No data" : view.metric.format(r.value)}">
        <div class="mini-bar-track"><span style="height:${((r.value || 0) / max) * 100}%"></span></div>
        <div class="mini-bar-value">${r.value == null ? "–" : view.metric.format(r.value)}</div>
        <div class="mini-bar-label">${DAY_SHORT[i]}</div>
      </div>`,
    )
    .join("")}</div>`;
}

export function renderDetails(el, cell, view, { isPinned, onClear }) {
  if (!cell) {
    el.innerHTML = `<p class="muted">No data available.</p>`;
    return;
  }
  const f = cellFacts(cell, view);
  const badge = isPinned
    ? `<span class="badge badge-pinned">Pinned</span>`
    : `<span class="badge">Peak slot</span>`;

  el.innerHTML = `
    <div class="detail-head">
      <div>
        ${badge}
        <h3 class="detail-title">${escapeHtml(cellTitle(cell, view))}</h3>
      </div>
      ${isPinned ? `<button type="button" class="ghost-button" data-action="clear">Unpin</button>` : ""}
    </div>
    <div class="detail-value">${cell.value == null ? "No data" : view.metric.format(cell.value)}<span class="detail-unit">${escapeHtml(view.metric.label.toLowerCase())}</span></div>
    ${comparison(cell, view)}
    <div class="detail-grid">
      <div>
        <h4>Slot breakdown</h4>
        <dl class="facts">${factRows(f)
          .map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`)
          .join("")}</dl>
      </div>
      <div>
        <h4>Same time, every weekday</h4>
        ${acrossDays(cell, view)}
      </div>
    </div>
    <h4>Most requested domains</h4>
    ${domainList(f.top, f.count, 5)}
    ${isPinned ? "" : `<p class="muted hint">Click any cell in the heatmap to pin its details here.</p>`}`;

  const clear = el.querySelector('[data-action="clear"]');
  if (clear) clear.addEventListener("click", onClear);
}
