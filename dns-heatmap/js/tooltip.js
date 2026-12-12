import { escapeHtml } from "./format.js";
import { cellFacts, cellTitle, domainList, factRows } from "./describe.js";

export function createTooltip(el) {
  function show(cell, view, point) {
    const f = cellFacts(cell, view);
    const value = cell.value == null ? "No data" : view.metric.format(cell.value);
    el.innerHTML = `
      <div class="tt-title">${escapeHtml(cellTitle(cell, view))}</div>
      <div class="tt-value">${value}<span class="tt-unit">${escapeHtml(view.metric.short)}</span></div>
      <dl class="tt-facts">${factRows(f)
        .map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`)
        .join("")}</dl>
      ${f.top.length ? `<div class="tt-sub">Top domains</div>${domainList(f.top, f.count, 3)}` : ""}
      <div class="tt-hint">Click to pin details</div>`;
    el.classList.add("is-visible");

    const pad = 16;
    const { width, height } = el.getBoundingClientRect();
    let x = point.x + pad;
    let y = point.y + pad;
    if (x + width > window.innerWidth - 8) x = point.x - width - pad;
    if (y + height > window.innerHeight - 8) y = point.y - height - pad;
    el.style.transform = `translate(${Math.max(8, x)}px, ${Math.max(8, y)}px)`;
  }

  function hide() {
    el.classList.remove("is-visible");
  }

  return { show, hide };
}
