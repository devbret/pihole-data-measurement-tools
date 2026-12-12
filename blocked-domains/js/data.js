export async function loadCounts(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
  return response.json();
}

function suffixOf(domain) {
  const parts = domain.split(".");
  return "." + parts[parts.length - 1];
}

export function toEntries(data) {
  const entries = Object.entries(data)
    .map(([domain, count]) => ({ domain, count: Number(count) }))
    .filter((d) => d.count > 0)
    .sort((a, b) => b.count - a.count || a.domain.localeCompare(b.domain));

  const total = d3.sum(entries, (d) => d.count);
  const ascending = entries.map((d) => d.count).sort(d3.ascending);
  let running = 0;

  entries.forEach((d, i) => {
    running += d.count;
    d.rank = i + 1;
    d.share = d.count / total;
    d.cumulative = running / total;
    d.suffix = suffixOf(d.domain);
    d.percentile = d3.bisectLeft(ascending, d.count) / entries.length;
  });

  return { entries, total };
}

export function summarize(entries, total) {
  const median = d3.median(entries, (d) => d.count) ?? 0;
  return {
    total,
    unique: entries.length,
    top: entries[0],
    top10Share: d3.sum(entries.slice(0, 10), (d) => d.count) / total,
    median,
    mean: total / entries.length,
    singletons: entries.filter((d) => d.count === 1).length,
    domainsFor80: entries.findIndex((d) => d.cumulative >= 0.8) + 1,
  };
}

export function suffixGroups(entries, total) {
  return d3
    .rollups(
      entries,
      (v) => ({ count: d3.sum(v, (d) => d.count), domains: v.length }),
      (d) => d.suffix
    )
    .map(([suffix, v]) => ({ key: suffix, suffix, ...v, share: v.count / total }))
    .sort((a, b) => b.count - a.count);
}

export function foldSuffixes(groups, total, slots) {
  if (groups.length <= slots) return groups;
  const head = groups.slice(0, slots - 1);
  const rest = groups.slice(slots - 1);
  const count = d3.sum(rest, (d) => d.count);
  head.push({
    key: "other",
    suffix: `Other (${rest.length})`,
    count,
    domains: d3.sum(rest, (d) => d.domains),
    share: count / total,
    members: rest.map((d) => d.suffix),
  });
  return head;
}
