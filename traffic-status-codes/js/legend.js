import { GROUPS } from "./config.js";
import { formatShare } from "./format.js";

export function renderLegend(el, data, state, { onToggle, onFocus, onReset }) {
  el.innerHTML = "";
  const items =
    state.grouping === "status"
      ? data.statuses.map((s) => ({ key: s.code, label: s.label, color: s.color, codes: [s.code], share: s.share }))
      : Object.entries(GROUPS)
          .map(([key, g]) => {
            const codes = data.statuses.filter((s) => s.group === key).map((s) => s.code);
            return { key, label: g.label, color: g.color, codes, share: d3.sum(codes, (c) => data.byCode.get(c).share) };
          })
          .filter((g) => g.codes.length);

  items.forEach((item) => {
    const off = item.codes.every((c) => state.hidden.has(c));
    const button = document.createElement("button");
    button.type = "button";
    button.className = `chip${off ? " is-off" : ""}`;
    button.setAttribute("aria-pressed", String(!off));
    button.title = off ? "Show in chart" : "Hide from chart";
    button.innerHTML = `<i class="swatch" style="background:${item.color}"></i><span>${item.label}</span><em>${formatShare(item.share)}</em>`;
    button.addEventListener("click", () => onToggle(item.codes, !off));
    button.addEventListener("mouseenter", () => !off && onFocus(item.key));
    button.addEventListener("mouseleave", () => onFocus(null));
    el.appendChild(button);
  });

  if (state.hidden.size) {
    const reset = document.createElement("button");
    reset.type = "button";
    reset.className = "chip chip-reset";
    reset.textContent = "Show all";
    reset.addEventListener("click", onReset);
    el.appendChild(reset);
  }
}
