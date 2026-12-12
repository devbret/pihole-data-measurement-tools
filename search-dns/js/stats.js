import { escapeHtml, fmt, formatDate, formatDay, hourLabel, share } from "./format.js";

function tile(label, value, sub, title = "") {
  return `<div class="tile"${title ? ` title="${escapeHtml(title)}"` : ""}><div class="tile-label">${label}</div><div class="tile-value">${value}</div><div class="tile-sub">${sub}</div></div>`;
}

export function datasetSubtitle(data) {
  const { meta } = data;
  return `${formatDate(meta.first_timestamp)} – ${formatDate(meta.last_timestamp)} · ${fmt.int(meta.total)} queries · ${fmt.int(meta.unique_domains)} domains · ${fmt.int(meta.unique_clients)} clients`;
}

export function renderStats(el, result, data) {
  const { totals, rows, scopeTotal } = result;
  const t = totals;
  const days = data.dayDates.map((date, i) => ({ date, total: t.days[i] ? d3.sum(t.days[i]) : 0 }));
  const active = days.filter((d) => d.total > 0).length;
  const peakDay = d3.greatest(days, (d) => d.total);
  const peakHour = d3.maxIndex(t.hours);
  const topClient = Object.entries(t.clients).sort((a, b) => b[1] - a[1])[0];
  const clientCount = Object.keys(t.clients).length;
  const top = rows.length ? d3.greatest(rows, (r) => r.count) : null;
  const fullyBlocked = rows.filter((r) => r.outcomes[2] === r.count).length;

  if (!rows.length) {
    el.innerHTML = tile("Matching domains", "0", `of ${fmt.int(data.meta.unique_domains)} in the export`);
    return;
  }

  el.innerHTML = [
    tile("Matching domains", fmt.int(rows.length), `${fmt.pct(share(rows.length, data.meta.unique_domains))} of ${fmt.int(data.meta.unique_domains)} seen`),
    tile("Queries", fmt.compact(t.count), `${fmt.pct(share(t.count, scopeTotal))} of all traffic in scope`, fmt.int(t.count)),
    tile("Blocked", fmt.pct(share(t.outcomes[2], t.count)), `${fmt.int(t.outcomes[2])} queries · ${fmt.int(fullyBlocked)} domains always blocked`),
    tile("Cached", fmt.pct(share(t.outcomes[0], t.count)), `${fmt.pct(share(t.outcomes[1], t.count))} forwarded upstream`),
    tile("Avg upstream reply", fmt.ms(t.avgReply), t.replyN ? `over ${fmt.int(t.replyN)} forwarded answers` : "no forwarded answers"),
    tile("Clients", fmt.int(clientCount), topClient ? `top: ${escapeHtml(data.clients[+topClient[0]])} (${fmt.pct(share(topClient[1], t.count))})` : "–"),
    tile("Active days", `${active} / ${days.length}`, `≈ ${fmt.dec(t.count / Math.max(1, active))} queries per active day`),
    tile("Busiest day", peakDay?.total ? formatDay(peakDay.date).replace(/, \d{4}$/, "") : "–", peakDay?.total ? `${fmt.int(peakDay.total)} queries` : "no queries"),
    tile("Busiest hour", t.count ? hourLabel(peakHour) : "–", t.count ? `${fmt.pct(share(t.hours[peakHour], t.count))} of matching queries` : "–"),
    tile("Most queried", top ? `<span class="tile-domain">${escapeHtml(top.name)}</span>` : "–", top ? `${fmt.int(top.count)} queries` : "–", top?.name),
  ].join("");
}
