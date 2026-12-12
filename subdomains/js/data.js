import { OUTCOMES } from "./config.js";

const parseDay = d3.timeParse("%Y-%m-%d");

function decorate(node, total) {
  const data = node.data;
  const s = data.stats;
  node.id = data.fqdn;
  node.name = node.parent ? data.name : data.fqdn;
  node.sortName = data.fqdn.split(".").reverse().join(".");
  node.stats = s;
  node.n = s.n;
  node.own = data.own;
  node.hosts = data.hosts;
  node.share = s.n / total;
  node.parentShare = node.parent ? s.n / node.parent.data.stats.n : 1;
  OUTCOMES.forEach((o, i) => {
    node[`${o.key}Share`] = s.n ? s.outcomes[i] / s.n : 0;
  });
  node.clients = s.clients;
  node.median = s.upstream ? s.upstream.median : null;
  node.p95 = s.upstream ? s.upstream.p95 : null;
  node.first = s.first;
  node.last = s.last;
  node.activeDays = s.activeDays;
}

export function prepare(report) {
  const root = d3.hierarchy(report.tree, (d) => (d.children && d.children.length ? d.children : null));
  const total = root.data.stats.n;
  const nodes = root.descendants();
  const byId = new Map();
  let maxDepth = 0;

  nodes.forEach((node) => {
    decorate(node, total);
    node.allChildren = node.children || null;
    node.expanded = false;
    node.shown = 0;
    maxDepth = Math.max(maxDepth, node.depth);
    byId.set(node.id, node);
  });

  const days = report.days.map(parseDay);
  const lastTimestamp = root.last;

  return { report, root, nodes, byId, total, maxDepth, days, lastTimestamp };
}

export function denseDaily(node, dayCount) {
  const rows = Array.from({ length: dayCount }, (_, i) => ({ i, cached: 0, forwarded: 0, blocked: 0, other: 0, total: 0 }));
  node.stats.daily.forEach(([i, ...counts]) => {
    const row = rows[i];
    OUTCOMES.forEach((o, k) => {
      row[o.key] = counts[k];
    });
    row.total = counts.reduce((a, b) => a + b, 0);
  });
  return rows;
}

export function matchNodes(nodes, query) {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return null;
  const matched = new Set();
  nodes.forEach((node) => {
    if (terms.every((t) => node.id.includes(t))) matched.add(node.id);
  });
  return matched;
}
