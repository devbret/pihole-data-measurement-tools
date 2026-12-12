import { formatAverage, formatCompact, formatCount, formatHourRange, formatShare } from "./format.js";

function tile({ label, value, sub, tone, color }) {
  const accent = color ? ` style="--tile-accent:${color}"` : "";
  return `<div class="tile${tone ? ` tile-${tone}` : ""}"${accent}>
    <p class="tile-label">${label}</p>
    <p class="tile-value">${value}</p>
    <p class="tile-sub">${sub}</p>
  </div>`;
}

export function renderTiles(el, data) {
  const { source, overall, statuses, buckets } = data;
  const hours = buckets.hour;
  const busiest = d3.greatest(hours, (h) => h.total);
  const quietest = d3.least(hours, (h) => h.total);
  const blockiest = d3.greatest(hours, (h) => h.blockRate);
  const top = statuses[0];
  const days = buckets.day;
  const peakDay = d3.greatest(days, (d) => d.total);

  el.innerHTML = [
    tile({
      label: "Total queries",
      value: formatCompact(source.rows),
      sub: `${formatCount(source.rows)} over ${source.days} days`,
    }),
    tile({
      label: "Queries per day",
      value: formatCompact(source.rows / Math.max(1, source.days)),
      sub: peakDay ? `Peak ${formatCompact(peakDay.total)} on ${d3.timeFormat("%b %-d")(peakDay.date)}` : "",
    }),
    tile({
      label: "Allowed",
      value: formatShare(overall.groups.allowed / overall.total),
      sub: `${formatCount(overall.groups.allowed)} queries`,
      tone: "allowed",
    }),
    tile({
      label: "Blocked",
      value: formatShare(overall.blockRate),
      sub: `${formatCount(overall.groups.blocked)} queries`,
      tone: "blocked",
    }),
    tile({
      label: "Cache hit rate",
      value: formatShare(overall.cacheRate),
      sub: "Cached vs. forwarded upstream",
    }),
    tile({
      label: "Busiest hour",
      value: formatHourRange(busiest.key),
      sub: `${formatAverage(busiest.total / busiest.divisor)} / day · quietest ${formatHourRange(quietest.key)}`,
    }),
    tile({
      label: "Highest block rate",
      value: formatHourRange(blockiest.key),
      sub: `${formatShare(blockiest.blockRate)} of that hour's queries`,
      tone: "blocked",
    }),
    tile({
      label: "Statuses seen",
      value: String(statuses.length),
      sub: `Most common: ${top.label}`,
      color: top.color,
    }),
  ].join("");
}
