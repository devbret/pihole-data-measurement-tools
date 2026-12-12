import { missingRuns } from "./data.js";
import { duration, escapeHtml, fmt, formatDate, share, shortHour } from "./format.js";

function tile(label, value, sub) {
  return `<div class="tile"><div class="tile-label">${label}</div><div class="tile-value">${value}</div><div class="tile-sub">${sub}</div></div>`;
}

export function renderStats(el, hours) {
  const active = hours.filter((h) => !h.missing);
  const sum = (key) => d3.sum(active, (h) => h[key]);
  const total = sum("queries");
  const peak = d3.greatest(active, (h) => h.queries);
  const upstream = active.filter((h) => h.upstream_median_ms != null);
  const typicalUpstream = d3.median(upstream, (h) => h.upstream_median_ms);
  const worstP95 = d3.greatest(upstream, (h) => h.upstream_p95_ms);
  const busiestClients = d3.greatest(active, (h) => h.clients);
  const runs = missingRuns(hours);
  const longest = d3.greatest(runs, (r) => r.length);
  const missing = d3.sum(runs, (r) => r.length);

  el.innerHTML = [
    tile("Queries", fmt.int(total), `${fmt.dec(active.length ? total / active.length : 0)} per active hour`),
    tile("Peak hour", peak ? fmt.int(peak.queries) : "–", peak ? shortHour(peak.date) : "no data"),
    tile("Blocked", fmt.pct(share(sum("blocked"), total)), `${fmt.int(sum("blocked"))} queries`),
    tile("Served from cache", fmt.pct(share(sum("cached"), total)), `${fmt.pct(share(sum("forwarded"), total))} forwarded upstream`),
    tile(
      "Upstream reply",
      fmt.ms(typicalUpstream),
      worstP95 ? `median hour · worst p95 ${fmt.ms(worstP95.upstream_p95_ms)}` : "no forwarded queries",
    ),
    tile("NXDOMAIN", fmt.pct(share(sum("nxdomain"), total)), `${fmt.int(sum("failed"))} SERVFAIL / REFUSED`),
    tile(
      "Most clients in an hour",
      busiestClients ? fmt.int(busiestClients.clients) : "–",
      `${fmt.int(d3.mean(active, (h) => h.domains))} unique domains per hour`,
    ),
    tile(
      "Coverage",
      fmt.pct(share(active.length, hours.length)),
      missing ? `${duration(missing)} missing · longest gap ${duration(longest.length)}` : "no gaps in this range",
    ),
  ].join("");
}

export function renderSubtitle(el, data) {
  const { meta, hours } = data;
  const top = meta.top_domains[0];
  el.innerHTML = `${formatDate(new Date(meta.first_timestamp * 1000))} – ${formatDate(new Date(meta.last_timestamp * 1000))} · ${fmt.int(meta.total)} queries over ${duration(hours.length)} · ${fmt.int(meta.unique_clients)} clients · most queried: ${top ? escapeHtml(top[0]) : "–"}`;
}
