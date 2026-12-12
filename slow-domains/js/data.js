import { METRICS } from "./config.js";

export async function loadReport(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
  const raw = await response.json();
  if (!Array.isArray(raw.domains)) {
    throw new Error("The JSON file uses the old format. Re-run app.py to regenerate it");
  }
  return raw;
}

function suffixOf(domain) {
  const parts = domain.split(".");
  return "." + parts[parts.length - 1];
}

export function slowCount(stats, edges, threshold) {
  if (!stats) return 0;
  const index = edges.indexOf(threshold);
  return d3.sum(stats.hist.slice(index + 1));
}

export function bucketLabels(edges) {
  return edges.concat(null).map((upper, i) => ({ index: i, lower: i === 0 ? 0 : edges[i - 1], upper }));
}

function metricValue(metric, stats, slow) {
  if (metric === "slow") return slow;
  if (metric === "slowShare") return slow / stats.n;
  return stats[metric];
}

export function buildEntries(raw, { basis, metric, threshold, minQueries }) {
  const edges = raw.buckets;
  const entries = [];
  raw.domains.forEach((d) => {
    const stats = d[basis];
    if (!stats || stats.n < minQueries) return;
    const slow = slowCount(stats, edges, threshold);
    entries.push({
      domain: d.domain,
      suffix: suffixOf(d.domain),
      hosts: d.hosts,
      clients: d.clients,
      cached: d.cached,
      blocked: d.blocked,
      all: d.all,
      upstream: d.upstream,
      stats,
      n: stats.n,
      slow,
      slowShare: slow / stats.n,
      value: metricValue(metric, stats, slow),
    });
  });

  entries.sort((a, b) => b.value - a.value || b.n - a.n || a.domain.localeCompare(b.domain));
  const ascending = entries.map((d) => d.value).sort(d3.ascending);
  entries.forEach((d, i) => {
    d.rank = i + 1;
    d.percentile = d3.bisectLeft(ascending, d.value) / entries.length;
  });
  return entries;
}

export function summarize(raw, entries, { basis, metric, threshold }) {
  const edges = raw.buckets;
  const overall = raw.overall[basis];
  const upstream = raw.overall.upstream;
  const all = raw.overall.all;
  const upstreamSlow = slowCount(upstream, edges, threshold);
  const overallSlow = slowCount(overall, edges, threshold);
  return {
    basis,
    metric,
    kind: METRICS[metric].kind,
    threshold,
    edges,
    overall,
    all,
    upstream,
    upstreamSlow,
    overallSlow,
    cached: raw.overall.cached,
    blocked: raw.overall.blocked,
    source: raw.source,
    totalDomains: raw.domains.length,
    eligible: entries.length,
    top: entries[0] ?? null,
    medianValue: d3.median(entries, (d) => d.value) ?? 0,
    withSlow: entries.filter((d) => d.slow > 0).length,
  };
}
