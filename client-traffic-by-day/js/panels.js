import { CATEGORY_LABELS, TYPE_SLOTS, WEEKDAYS } from "./config.js";
import { punchcardSummary, seriesColor } from "./data.js";
import {
  escapeHtml,
  formatChange,
  formatCompact,
  formatCount,
  formatDate,
  formatDateTime,
  formatMs,
  formatShare,
  formatShortDate,
  plural,
} from "./format.js";
import { heatColor } from "./heatmap.js";
import { rows } from "./tooltip.js";

function tip(html) {
  return `data-tip="${escapeHtml(html)}"`;
}

function tile(label, value, sub, { text = false, swatch = null } = {}) {
  const mark = swatch ? `<span class="swatch" style="background:${swatch}"></span>` : "";
  return `<div class="tile">
    <div class="tile-label">${label}</div>
    <div class="tile-value${text ? " is-text" : ""}">${mark}${value}</div>
    <div class="tile-sub">${sub}</div>
  </div>`;
}

export function renderTiles(container, summary, overall) {
  const top = summary.top;
  const reply = overall.reply_ms;
  container.innerHTML = [
    tile("Queries", formatCount(summary.total), `${formatCompact(summary.avgPerDay)} per day · trend ${formatChange(summary.change)}`),
    tile("Active clients", `${summary.activeClients} <small>of ${summary.stats.length}</small>`, "sent at least one query"),
    tile("Busiest day", formatCount(summary.busiest.count), formatDate(summary.busiest.date)),
    tile("Quietest day", formatCount(summary.quietest.count), formatDate(summary.quietest.date)),
    tile("Top client", escapeHtml(top.client.client), `${formatShare(summary.total ? top.total / summary.total : 0)} of queries`, {
      text: true,
      swatch: seriesColor(top.client.colorKey),
    }),
    tile("Blocked", formatShare(summary.total ? summary.blocked / summary.total : 0), `${formatCount(summary.blocked)} queries`),
    tile("Cache hits", formatShare(summary.total ? summary.cached / summary.total : 0), `${formatCount(summary.cached)} answered locally`),
    tile("Upstream reply", formatMs(reply?.median), reply ? `median · p95 ${formatMs(reply.p95)}` : "no forwarded queries"),
  ].join("");
}

function hbars(items, { total, color }) {
  const max = d3.max(items, (d) => d.count) || 1;
  return `<div class="hbars">${items
    .map(
      (d) => `<div class="hbar" ${tip(rows(escapeHtml(d.label), [["Queries", formatCount(d.count)], ["Share", formatShare(total ? d.count / total : 0)]]))}>
        <span class="hbar-label">${escapeHtml(d.label)}</span>
        <span class="hbar-track"><span style="width:${Math.max(d.count ? 1 : 0, (d.count / max) * 100)}%;background:${color}"></span></span>
        <span class="hbar-value">${formatShare(total ? d.count / total : 0)}</span>
      </div>`
    )
    .join("")}</div>`;
}

function typeItems(types) {
  const head = types.slice(0, TYPE_SLOTS - 1).map(([label, count]) => ({ label, count }));
  const rest = types.slice(TYPE_SLOTS - 1);
  if (rest.length === 1) head.push({ label: rest[0][0], count: rest[0][1] });
  else if (rest.length > 1) head.push({ label: `Other (${rest.map((r) => r[0]).join(", ")})`, count: d3.sum(rest, (r) => r[1]) });
  return head;
}

function domainList(list, total, emptyText) {
  if (!list.length) return `<p class="details-empty">${emptyText}</p>`;
  const max = list[0][1];
  return `<ol class="domain-list">${list
    .map(
      ([domain, count]) => `<li ${tip(rows(escapeHtml(domain), [["Queries", formatCount(count)], ["Share of client", formatShare(total ? count / total : 0)]]))}>
        <span class="domain">${escapeHtml(domain)}</span>
        <span class="num">${formatCount(count)}</span>
        <span class="mini-bar"><span style="width:${(count / max) * 100}%"></span></span>
      </li>`
    )
    .join("")}</ol>`;
}

function punchcardSvg(punchcard, total) {
  const cell = 14;
  const gap = 2;
  const left = 34;
  const top = 4;
  const width = left + 24 * cell;
  const height = top + 7 * cell + 18;
  const max = d3.max(punchcard.flat()) || 0;
  const color = heatColor(max, true);
  const cells = punchcard
    .flatMap((row, day) =>
      row.map((v, hour) => {
        const label = `${WEEKDAYS[day]} ${String(hour).padStart(2, "0")}:00–${String(hour + 1).padStart(2, "0")}:00`;
        return `<rect x="${left + hour * cell}" y="${top + day * cell}" width="${cell - gap}" height="${cell - gap}" rx="2" fill="${color(v)}" ${tip(
          rows(label, [["Queries", formatCount(v)], ["Share", formatShare(total ? v / total : 0)]])
        )}></rect>`;
      })
    )
    .join("");
  const dayLabels = WEEKDAYS.map((d, i) => `<text class="chart-label-secondary" x="0" y="${top + i * cell + cell / 2}" dy="0.3em">${d}</text>`).join("");
  const hourLabels = [0, 6, 12, 18, 23]
    .map((h) => `<text class="chart-label-secondary" x="${left + h * cell + (cell - gap) / 2}" y="${top + 7 * cell + 12}" text-anchor="middle">${String(h).padStart(2, "0")}</text>`)
    .join("");
  return `<svg class="punchcard" viewBox="0 0 ${width} ${height}" role="img" aria-label="Queries by weekday and hour">${dayLabels}${cells}${hourLabels}</svg>`;
}

function stat(label, value, sub = "") {
  return `<div><dt>${label}</dt><dd>${value}${sub ? `<small>${sub}</small>` : ""}</dd></div>`;
}

export function renderDetails(container, { client, stats, summary, overall, clientCount }) {
  const profile = client ?? overall;
  const range = stats ?? {
    total: summary.total,
    blocked: summary.blocked,
    cached: summary.cached,
    activeDays: summary.activeDays,
    days: summary.days,
    avgPerActiveDay: summary.activeDays ? summary.total / summary.activeDays : 0,
    peak: { date: summary.busiest.date, count: summary.busiest.count },
    change: summary.change,
  };
  const color = client ? seriesColor(client.colorKey) : "var(--series-1)";
  const timing = punchcardSummary(profile.punchcard);
  const total = profile.total;
  const reply = profile.reply_ms;
  const categories = Object.entries(profile.categories)
    .map(([key, count]) => ({ label: CATEGORY_LABELS[key] ?? key, count }))
    .filter((d) => d.count > 0)
    .sort((a, b) => b.count - a.count);

  const title = client
    ? `<h2><span class="swatch" style="background:${color}"></span>${escapeHtml(client.client)}</h2>
       <p class="panel-note">#${client.rank} of ${clientCount} by all-time queries${client.colorKey === "other" ? " · drawn as a dashed line in the chart" : ""}</p>`
    : `<h2>All clients</h2><p class="panel-note">Select a client in the legend, chart, heatmap or table for its own profile.</p>`;

  container.innerHTML = `
    <div class="panel-head">
      <div>${title}</div>
      ${client ? `<button type="button" data-action="clear" title="Back to all clients (Esc)">Clear</button>` : ""}
    </div>

    <h3 class="section-label">Selected range</h3>
    <dl class="details-grid">
      ${stat("Queries", formatCount(range.total))}
      ${client ? stat("Share of traffic", formatShare(stats.share)) : stat("Clients active", `${summary.activeClients} of ${clientCount}`)}
      ${stat("Active days", `${range.activeDays} of ${range.days}`)}
      ${stat("Avg per active day", formatCompact(range.avgPerActiveDay))}
      ${stat("Peak day", range.peak ? formatCount(range.peak.count) : "—", range.peak ? formatShortDate(range.peak.date) : "")}
      ${stat("Trend", formatChange(range.change), "2nd vs 1st half")}
      ${stat("Blocked", formatShare(range.total ? range.blocked / range.total : NaN), formatCount(range.blocked))}
      ${stat("Cache hits", formatShare(range.total ? range.cached / range.total : NaN), formatCount(range.cached))}
    </dl>

    <h3 class="section-label">Whole period</h3>
    <dl class="details-grid">
      ${stat("Total queries", formatCount(total))}
      ${stat("Unique domains", formatCount(profile.unique_domains))}
      ${stat("Upstream median", formatMs(reply?.median), reply ? `p95 ${formatMs(reply.p95)}` : "")}
      ${stat("Upstream mean", formatMs(reply?.mean), reply ? plural(reply.count, "reply", "replies") : "")}
      ${stat("Busiest hour", `${String(timing.busiestHour).padStart(2, "0")}:00`, formatShare(total ? timing.hours[timing.busiestHour] / total : 0))}
      ${stat("Busiest weekday", WEEKDAYS[timing.busiestWeekday], formatShare(total ? timing.weekdays[timing.busiestWeekday] / total : 0))}
      ${stat("Overnight (00–06)", formatShare(timing.nightShare))}
      ${stat("Weekend share", formatShare(timing.weekendShare))}
      ${stat("First seen", formatDateTime(new Date(profile.first_seen * 1000)))}
      ${stat("Last seen", formatDateTime(new Date(profile.last_seen * 1000)))}
    </dl>

    <h3 class="section-label">How queries were answered</h3>
    ${hbars(categories, { total, color })}

    <h3 class="section-label">Query types</h3>
    ${hbars(typeItems(profile.types), { total, color })}

    <h3 class="section-label">Weekly rhythm <span>local time, whole period, darker is busier</span></h3>
    ${punchcardSvg(profile.punchcard, total)}

    <h3 class="section-label">Top domains</h3>
    ${domainList(profile.top_domains, total, "No domains recorded.")}

    <h3 class="section-label">Top blocked domains</h3>
    ${domainList(profile.top_blocked, total, "Nothing was blocked for this client.")}
  `;
}

function sparkline(values, color) {
  const w = 96;
  const h = 22;
  const max = d3.max(values) || 1;
  const x = d3.scaleLinear().domain([0, Math.max(1, values.length - 1)]).range([1, w - 1]);
  const y = d3.scaleLinear().domain([0, max]).range([h - 2, 2]);
  const area = d3.area().x((d, i) => x(i)).y0(h - 1).y1(y)(values);
  const line = d3.line().x((d, i) => x(i)).y(y)(values);
  return `<svg class="sparkline" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">
    <path d="${area}" style="fill:${color}" class="spark-area"></path>
    <path d="${line}" style="stroke:${color}" class="spark-line"></path>
  </svg>`;
}

export const SORTERS = {
  client: (s) => s.client.client.split(/[.:]/).map((p) => p.padStart(5, "0")).join("."),
  total: (s) => s.total,
  share: (s) => s.total,
  blocked: (s) => s.blockedRate ?? -1,
  cached: (s) => s.cachedRate ?? -1,
  active: (s) => s.activeDays,
  avg: (s) => s.avgPerActiveDay,
  peak: (s) => s.peak?.count ?? 0,
  change: (s) => (s.change == null ? -Infinity : s.change),
  unique: (s) => s.client.unique_domains,
};

export function renderTable(tbody, stats, { selected, maxShare }) {
  if (stats.length === 0) {
    tbody.innerHTML = `<tr class="empty-row"><td colspan="11">No clients match the search.</td></tr>`;
    return;
  }
  tbody.innerHTML = stats
    .map((s) => {
      const c = s.client;
      const color = seriesColor(c.colorKey);
      return `<tr data-client="${escapeHtml(c.client)}" class="${c.client === selected ? "is-selected" : ""}${s.total === 0 ? " is-idle" : ""}">
        <td class="client"><span class="swatch" style="background:${color}"></span>${escapeHtml(c.client)}</td>
        <td class="num">${formatCount(s.total)}</td>
        <td class="num"><span class="share-cell">${formatShare(s.share)}<span class="share-bar"><span style="width:${maxShare ? (s.share / maxShare) * 100 : 0}%"></span></span></span></td>
        <td class="num">${formatShare(s.blockedRate ?? NaN)}</td>
        <td class="num">${formatShare(s.cachedRate ?? NaN)}</td>
        <td class="num">${s.activeDays}/${s.days}</td>
        <td class="num">${formatCompact(s.avgPerActiveDay)}</td>
        <td class="num">${s.peak ? `${formatCount(s.peak.count)} <small>${formatShortDate(s.peak.date)}</small>` : "—"}</td>
        <td class="num change">${formatChange(s.change)}</td>
        <td>${sparkline(s.counts, color)}</td>
        <td class="num">${formatCount(c.unique_domains)}</td>
      </tr>`;
    })
    .join("");
}
