import { renderColumns } from "./charts.js";
import { fmtDay, fmtDayLong, fmtPct } from "./format.js";
import { sessionsPerDay } from "./stats.js";

export function renderSparkline(el, captionEl, sessionList) {
  const daily = sessionsPerDay(sessionList);
  renderColumns(el, daily, {
    height: 72,
    tickEvery: Math.max(1, Math.ceil(daily.length / 5)),
    titleFormat: (d) => `${fmtDayLong(d.date)}: ${d.value} session${d.value === 1 ? "" : "s"}`,
    highlight: (d) => d.value === d3.max(daily, (x) => x.value),
  });
  if (!daily.length) {
    captionEl.textContent = "";
    return;
  }
  const active = daily.filter((d) => d.value > 0).length;
  captionEl.innerHTML = `Seen on <b>${active}</b> of ${daily.length} days (${fmtPct(active / daily.length, 0)}) · first <b>${fmtDay(
    daily[0].date
  )}</b>, last <b>${fmtDay(daily[daily.length - 1].date)}</b>`;
}
