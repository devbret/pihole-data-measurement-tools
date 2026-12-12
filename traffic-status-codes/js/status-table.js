import { GROUPS } from "./config.js";
import { formatAverage, formatCount, formatDuration, formatShare } from "./format.js";
import { sparkBars } from "./sparkline.js";

const ACCESSORS = {
  code: (s) => +s.code,
  label: (s) => s.label,
  group: (s) => s.group,
  count: (s) => s.count,
  perDay: (s) => s.perDay,
  domains: (s) => s.domains,
  reply: (s) => (s.reply_time ? s.reply_time.median : -1),
};

export function renderStatusTable(table, data, state, { onSelect, onToggle, onSort }) {
  const { key, dir } = state.sort;
  const accessor = ACCESSORS[key];
  const sorted = [...data.statuses].sort((a, b) => {
    const result = d3.ascending(accessor(a), accessor(b));
    return dir === "asc" ? result : -result;
  });
  const maxShare = d3.max(data.statuses, (s) => s.share) || 1;

  table.querySelectorAll("th[data-sort]").forEach((th) => {
    th.classList.toggle("is-sorted", th.dataset.sort === key);
    th.dataset.dir = th.dataset.sort === key ? dir : "";
    th.onclick = () => onSort(th.dataset.sort);
  });

  const body = table.querySelector("tbody");
  body.innerHTML = sorted
    .map((s) => {
      const hidden = state.hidden.has(s.code);
      return `<tr data-code="${s.code}" class="${state.selected === s.code ? "is-selected" : ""}${hidden ? " is-hidden" : ""}" tabindex="0">
        <td><input type="checkbox" class="row-toggle" ${hidden ? "" : "checked"} aria-label="Show ${s.label} in chart" /></td>
        <td class="num"><span class="code-pill" style="--pill:${s.color}">${s.code}</span></td>
        <td><div class="status-name">${s.label}</div><div class="status-desc">${s.description}</div></td>
        <td><span class="group-tag group-${s.group}">${GROUPS[s.group].label}</span></td>
        <td class="num">${formatCount(s.count)}</td>
        <td class="share-cell"><span class="share-bar"><i style="width:${(s.share / maxShare) * 100}%;background:${s.color}"></i></span><span>${formatShare(s.share)}</span></td>
        <td class="num">${formatAverage(s.perDay)}</td>
        <td class="num">${formatCount(s.domains)}</td>
        <td class="num">${s.reply_time ? formatDuration(s.reply_time.median) : "—"}</td>
        <td>${sparkBars(s.hourly, s.color)}</td>
      </tr>`;
    })
    .join("");

  body.querySelectorAll("tr").forEach((tr) => {
    const code = tr.dataset.code;
    tr.addEventListener("click", (e) => {
      if (e.target.classList.contains("row-toggle")) return;
      onSelect(code);
    });
    tr.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onSelect(code);
      }
    });
    tr.querySelector(".row-toggle").addEventListener("change", (e) => onToggle([code], !e.target.checked));
  });
}
