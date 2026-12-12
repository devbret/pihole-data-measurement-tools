import { OUTCOMES, QUERY_TYPES } from "./config.js";
import { clock, escapeHtml, fmt, hodLabel, hourLabel, share } from "./format.js";

function comparison(hour, typical) {
  const base = typical.get(hour.hod);
  if (!base || hour.missing) return "";
  const diff = (hour.queries / base - 1) * 100;
  const word = diff >= 0 ? "above" : "below";
  return `<p class="detail-compare">${Math.abs(diff).toFixed(0)}% ${word} a typical ${hodLabel(hour.hod)} hour (median ${fmt.int(base)} queries)</p>`;
}

function outcomeBar(hour) {
  const segments = OUTCOMES.filter((o) => hour[o.key] > 0)
    .map((o) => `<span style="flex:${hour[o.key]};background:${o.color}" title="${o.label}: ${fmt.int(hour[o.key])}"></span>`)
    .join("");
  const legend = OUTCOMES.map(
    (o) => `<li><span class="swatch" style="background:${o.color}"></span><span>${o.label}</span><span class="num">${fmt.int(hour[o.key])}</span><span class="num muted">${fmt.pct(share(hour[o.key], hour.queries))}</span></li>`,
  ).join("");
  return `<div class="outcome-bar">${segments}</div><ul class="outcome-legend">${legend}</ul>`;
}

function typeBars(hour) {
  const max = d3.max(QUERY_TYPES, (k) => hour.types[k]) || 1;
  return `<div class="mini-bars">${QUERY_TYPES.map(
    (k) => `<div class="mini-bar" title="${k}: ${fmt.int(hour.types[k])}">
      <div class="mini-bar-track"><span style="height:${(hour.types[k] / max) * 100}%"></span></div>
      <div class="mini-bar-value">${fmt.compact(hour.types[k])}</div>
      <div class="mini-bar-label">${k === "other" ? "Other" : k}</div>
    </div>`,
  ).join("")}</div>`;
}

function facts(hour) {
  const rows = [
    ["Active clients", fmt.int(hour.clients)],
    ["Unique domains", fmt.int(hour.domains)],
    ["NXDOMAIN", `${fmt.int(hour.nxdomain)} <span class="muted">(${fmt.pct(hour.nxdomain_pct)})</span>`],
    ["SERVFAIL / REFUSED", fmt.int(hour.failed)],
    ["Median reply, all", fmt.ms(hour.reply_median_ms)],
    ["Upstream median", fmt.ms(hour.upstream_median_ms)],
    ["Upstream p95", fmt.ms(hour.upstream_p95_ms)],
    ["Slowest reply", fmt.ms(hour.reply_max_ms)],
  ];
  return `<dl class="facts">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>`;
}

function leader(label, entry, total) {
  if (!entry) return "";
  return `<div class="leader"><div class="leader-label">${label}</div><div class="leader-row"><span class="domain-name" title="${escapeHtml(entry[0])}">${escapeHtml(entry[0])}</span><span class="domain-count">${fmt.int(entry[1])}<span class="muted"> · ${fmt.pct(share(entry[1], total))}</span></span></div></div>`;
}

export function renderDetails(el, hour, { typical, isPinned, onClear }) {
  if (!hour) {
    el.innerHTML = `<p class="muted">No data in this range.</p>`;
    return;
  }
  const badge = isPinned ? `<span class="badge badge-pinned">Pinned hour</span>` : `<span class="badge">Busiest hour in range</span>`;
  const head = `
    <div class="detail-head">
      <div>${badge}<h3 class="detail-title">${escapeHtml(hourLabel(hour.date))}</h3></div>
      ${isPinned ? `<button type="button" class="ghost-button" data-action="clear">Unpin</button>` : ""}
    </div>`;

  if (hour.missing) {
    el.innerHTML = `${head}<p class="muted">No queries were recorded between ${clock(hour.date)} and ${clock(new Date(hour.date.getTime() + 3600e3))}. Pi-hole may have been offline or the log was rotated.</p>`;
  } else {
    el.innerHTML = `${head}
      <div class="detail-value">${fmt.int(hour.queries)}<span class="detail-unit">queries</span></div>
      ${comparison(hour, typical)}
      <h4>How queries were handled</h4>
      ${outcomeBar(hour)}
      <div class="detail-grid">
        <div><h4>Hour breakdown</h4>${facts(hour)}</div>
        <div><h4>Query types</h4>${typeBars(hour)}</div>
      </div>
      <div class="leaders">
        ${leader("Top domain", hour.top_domain, hour.queries)}
        ${leader("Busiest client", hour.top_client, hour.queries)}
      </div>
      ${isPinned ? "" : `<p class="muted hint">Click the timeline or a table row to pin an hour here.</p>`}`;
  }

  const clear = el.querySelector('[data-action="clear"]');
  if (clear) clear.addEventListener("click", onClear);
}
