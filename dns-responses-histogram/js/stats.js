import { SOURCE_BY_KEY } from "./config.js";
import { duration, escapeHtml, fmt, formatDate, multiple, tickDuration } from "./format.js";

function tile(label, value, sub, extra = "") {
  return `<div class="tile${extra}"><div class="tile-label">${label}</div><div class="tile-value">${value}</div><div class="tile-sub">${sub}</div></div>`;
}

function upstreamTile(upstreams) {
  if (upstreams.length < 2) {
    const only = upstreams[0];
    return tile("Upstream servers", only ? escapeHtml(only.label) : "–", only ? `p90 ${duration(only.p90)}` : "No forwarded queries");
  }
  const [fast, slow] = [...upstreams].sort((a, b) => a.p90 - b.p90);
  return tile(
    "Fastest upstream",
    escapeHtml(fast.label),
    `p90 ${duration(fast.p90)} vs ${duration(slow.p90)} on ${escapeHtml(slow.label)}`,
  );
}

export function renderStats(el, data) {
  const { meta, overall, by_source: src, breakdowns, slowest_queries: slowest } = data;
  const p = overall.percentiles;
  const cacheShare = meta.timed ? src.cache.count / meta.timed : 0;
  const top = slowest[0];

  el.innerHTML = [
    tile("Answered queries", fmt.compact(meta.timed), `${fmt.int(meta.missing)} logged without a reply time`),
    tile("Median reply", duration(overall.p50), `mean ${duration(overall.mean)}, pulled up by the tail`),
    tile("90th percentile", duration(p.p90), `p95 ${duration(p.p95)}`),
    tile("99th percentile", duration(p.p99), `p99.9 ${duration(p.p99_9)}`),
    tile("Served from cache", fmt.pct(cacheShare * 100), `median ${duration(src.cache.p50)}`),
    tile(
      `${SOURCE_BY_KEY.forwarded.label} median`,
      duration(src.forwarded.p50),
      `${multiple(src.forwarded.p50, src.cache.p50)} slower than a cache hit`,
    ),
    upstreamTile(breakdowns.upstream),
    tile("Slowest reply", duration(overall.max), top ? escapeHtml(top.domain || "unknown domain") : "–", " tile-clip"),
  ].join("");

  return `${formatDate(meta.first_timestamp)} – ${formatDate(meta.last_timestamp)} · ${meta.days} days · ${fmt.int(meta.total)} queries from ${fmt.int(meta.unique_clients)} clients to ${fmt.int(meta.unique_domains)} domains`;
}

export function renderBudget(el, data) {
  const { thresholds, meta } = data;
  const rows = thresholds
    .map(
      (t) => `<li class="budget-row">
        <span class="budget-label">Under ${tickDuration(t.ms)}</span>
        <span class="meter" role="img" aria-label="${fmt.pct(t.pct)} of answered queries"><span style="width:${t.pct}%"></span></span>
        <span class="budget-pct">${fmt.pct(t.pct, t.pct >= 99 ? 2 : 1)}</span>
        <span class="budget-count muted">${fmt.int(t.count)}</span>
      </li>`,
    )
    .join("");
  const last = thresholds.at(-1);
  const over = last ? meta.timed - last.count : 0;
  el.innerHTML = `<ul class="budget">${rows}</ul>
    <p class="hint muted">${fmt.int(over)} queries (${fmt.share(over, meta.timed)}) took ${last ? tickDuration(last.ms) : "–"} or longer.</p>`;
}
