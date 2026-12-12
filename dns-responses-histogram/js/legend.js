import { SOURCES, SOURCE_BY_KEY, seriesColor } from "./config.js";
import { fmt } from "./format.js";

export function renderLegend(el, { visible, totals, denominator, locked, onToggle }) {
  const items = locked ? [SOURCE_BY_KEY.forwarded] : SOURCES;
  el.innerHTML = items
    .map((s) => {
      const on = locked || visible.has(s.key);
      return `<button type="button" class="legend-item" data-key="${s.key}" aria-pressed="${on}" ${locked ? "disabled" : ""} title="${s.description}">
        <span class="key-dot" style="background:${seriesColor(s.key)}"></span>
        <span>${s.label}</span>
        <span class="legend-share">${fmt.share(totals[s.key] || 0, denominator)}</span>
      </button>`;
    })
    .join("");

  if (locked) return;
  el.querySelectorAll(".legend-item").forEach((button) =>
    button.addEventListener("click", () => onToggle(button.dataset.key)),
  );
}
