import { DAYS } from "./config.js";
import { escapeHtml, fmt, formatDate, slotRange } from "./format.js";

function tile(label, value, sub) {
  return `<div class="tile"><div class="tile-label">${label}</div><div class="tile-value">${value}</div><div class="tile-sub">${sub}</div></div>`;
}

function hourExtremes(data) {
  const block = data.resolutions["60"];
  const all = DAYS.flatMap((day) =>
    d3.range(24).map((slot) => {
      const r = block.cells.get(`${day}|${slot}`);
      const occ = data.occ[day] || 0;
      return { day, slot, avg: r && occ ? r.count / occ : 0 };
    }),
  );
  return { busiest: d3.greatest(all, (d) => d.avg), quietest: d3.least(all, (d) => d.avg) };
}

export function renderStats(el, data) {
  const { meta, totalDays } = data;
  const { busiest, quietest } = hourExtremes(data);
  const dayAvgs = DAYS.map((day) => {
    const r = data.days.get(day);
    const occ = data.occ[day] || 0;
    return { day, avg: r && occ ? r.count / occ : 0 };
  });
  const busiestDay = d3.greatest(dayAvgs, (d) => d.avg);
  const quietestDay = d3.least(dayAvgs, (d) => d.avg);
  const blockedPct = meta.total ? (meta.blocked / meta.total) * 100 : 0;
  const top = meta.top_domains[0];

  el.innerHTML = [
    tile("Total queries", fmt.int(meta.total), `${totalDays} days captured`),
    tile("Per day", fmt.int(totalDays ? meta.total / totalDays : 0), `≈ ${fmt.dec(totalDays ? meta.total / totalDays / 1440 : 0)} per minute`),
    tile("Blocked", fmt.pct(blockedPct), `${fmt.int(meta.blocked)} queries`),
    tile("Clients", fmt.int(meta.unique_clients), `${fmt.int(meta.unique_domains)} unique domains`),
    tile("Avg reply", meta.avg_reply_ms == null ? "–" : fmt.ms(meta.avg_reply_ms), "across all answered queries"),
    tile("Busiest hour", `${busiest.day.slice(0, 3)} ${slotRange(busiest.slot, 60).split("–")[0]}`, `${fmt.dec(busiest.avg)} queries on average`),
    tile("Quietest hour", `${quietest.day.slice(0, 3)} ${slotRange(quietest.slot, 60).split("–")[0]}`, `${fmt.dec(quietest.avg)} queries on average`),
    tile("Busiest weekday", busiestDay.day, `${fmt.int(busiestDay.avg)}/day vs ${fmt.int(quietestDay.avg)} on ${quietestDay.day}s`),
  ].join("");

  return {
    subtitle: `${formatDate(meta.first_timestamp)} – ${formatDate(meta.last_timestamp)} · ${totalDays} days · most queried: ${top ? escapeHtml(top[0]) : "–"}`,
  };
}
