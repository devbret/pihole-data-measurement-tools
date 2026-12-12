import { GROUPS } from "./config.js";
import { formatCount, formatShare } from "./format.js";
import { hideTooltip, moveTooltip, rows, showTooltip } from "./tooltip.js";

export function renderComposition(el, groupsEl, data, state, { onSelect }) {
  const ordered = Object.keys(GROUPS).flatMap((g) => data.statuses.filter((s) => s.group === g));
  el.innerHTML = "";
  ordered.forEach((s) => {
    const seg = document.createElement("button");
    seg.type = "button";
    seg.className = `mix-segment${state.selected === s.code ? " is-selected" : ""}`;
    seg.style.flexGrow = s.count;
    seg.style.background = s.color;
    seg.setAttribute("aria-label", `${s.label}: ${formatShare(s.share)}`);
    if (s.share >= 0.06) seg.innerHTML = `<span>${formatShare(s.share)}</span>`;
    seg.addEventListener("mouseenter", (e) =>
      showTooltip(e, rows(s.label, [["Queries", formatCount(s.count)], ["Share", formatShare(s.share)], ["Group", GROUPS[s.group].label]])),
    );
    seg.addEventListener("mousemove", moveTooltip);
    seg.addEventListener("mouseleave", hideTooltip);
    seg.addEventListener("click", () => onSelect(s.code));
    el.appendChild(seg);
  });

  groupsEl.innerHTML = Object.entries(GROUPS)
    .map(([key, g]) => {
      const members = data.statuses.filter((s) => s.group === key);
      const count = d3.sum(members, (s) => s.count);
      const list = members.length
        ? members.map((s) => `<span><i class="swatch" style="background:${s.color}"></i>${s.label}</span>`).join("")
        : `<span class="muted">none recorded</span>`;
      return `<div class="mix-group">
        <p class="mix-group-head"><i class="swatch swatch-lg" style="background:${g.color}"></i><b>${g.label}</b><em>${formatShare(count / data.overall.total)}</em><span class="muted">${formatCount(count)}</span></p>
        <p class="mix-members">${list}</p>
      </div>`;
    })
    .join("");
}
