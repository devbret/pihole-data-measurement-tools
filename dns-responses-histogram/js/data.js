import { DATA_FILE, SOURCE_KEYS } from "./config.js";

export async function loadData() {
  const raw = await d3.json(DATA_FILE);
  const log = raw.histogram.log;
  const bins = log.edges.slice(0, -1).map((lo, i) => {
    const counts = Object.fromEntries(SOURCE_KEYS.map((k) => [k, log.counts[k]?.[i] ?? 0]));
    return { i, lo, hi: log.edges[i + 1], counts };
  });

  const lin = raw.histogram.linear;
  const linearBins = lin.counts.map((n, i) => ({
    i,
    lo: lin.edges[i],
    hi: lin.edges[i + 1],
    counts: { forwarded: n },
  }));

  const sourceTotals = Object.fromEntries(SOURCE_KEYS.map((k) => [k, d3.sum(bins, (b) => b.counts[k])]));

  return {
    ...raw,
    bins,
    linearBins,
    linear: lin,
    sourceTotals,
    timedTotal: d3.sum(SOURCE_KEYS, (k) => sourceTotals[k]),
  };
}

export const binSum = (bin, keys) => d3.sum(keys, (k) => bin.counts[k] || 0);

export function binQuantile(bins, keys, q) {
  const total = d3.sum(bins, (b) => binSum(b, keys));
  if (!total) return null;
  const target = q * total;
  let cum = 0;
  for (const b of bins) {
    const n = binSum(b, keys);
    if (n && cum + n >= target) {
      const f = (target - cum) / n;
      return b.lo > 0 ? b.lo * Math.pow(b.hi / b.lo, f) : b.lo + (b.hi - b.lo) * f;
    }
    cum += n;
  }
  return bins.at(-1).hi;
}

export function peakBin(bins, key) {
  const best = d3.greatest(bins, (b) => b.counts[key] || 0);
  return best && best.counts[key] ? Math.sqrt(best.lo * best.hi) : null;
}
