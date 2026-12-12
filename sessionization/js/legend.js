import { balanceColor } from "./scales.js";

export function renderLegend(el) {
  const stops = d3.range(0, 1.0001, 0.1).map((t) => `${balanceColor(-1 + 2 * t)} ${t * 100}%`);
  el.innerHTML = `
    <div class="lg-item">
      <svg width="34" height="18" viewBox="0 0 34 18" aria-hidden="true">
        <circle cx="5" cy="13" r="3" fill="#9fb0c0"/><circle cx="21" cy="9" r="8" fill="#9fb0c0"/>
      </svg>
      <span>Size = queries</span>
    </div>
    <div class="lg-item">
      <svg width="34" height="18" viewBox="0 0 34 18" aria-hidden="true">
        <line x1="2" y1="5" x2="26" y2="5" stroke="#7dd3fc" stroke-width="1"/>
        <line x1="2" y1="13" x2="26" y2="13" stroke="#7dd3fc" stroke-width="4"/>
        <path d="M26,10 L33,13 L26,16Z" fill="#7dd3fc"/>
      </svg>
      <span>Arrow = A then B, width = count</span>
    </div>
    <div class="lg-item grad">
      <span class="lg-end">sink</span>
      <span class="lg-bar" style="background:linear-gradient(90deg, ${stops.join(",")})"></span>
      <span class="lg-end">source</span>
    </div>`;
}
