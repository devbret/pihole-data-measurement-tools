import { DATA_FILES } from "./config.js";
import { parseTime } from "./format.js";

export async function loadData() {
  const [transitions, sessions, byClient] = await Promise.all([
    d3.json(DATA_FILES.transitions),
    d3.json(DATA_FILES.sessions).catch(() => []),
    d3.json(DATA_FILES.byClient).catch(() => null),
  ]);
  sessions.forEach((s, i) => {
    s._uid = i;
    s._start = parseTime(s.start);
    s._end = parseTime(s.end);
    if (!Array.isArray(s.domains)) s.domains = [];
  });
  return { transitions, sessions, byClient };
}

export function listClients(sessions) {
  return Array.from(new Set(sessions.map((d) => d.client))).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true })
  );
}

export function indexSessionsByDomain(sessions) {
  const domainToSessions = new Map();
  sessions.forEach((s) => {
    new Set(s.domains).forEach((dom) => {
      if (!domainToSessions.has(dom)) domainToSessions.set(dom, []);
      domainToSessions.get(dom).push(s);
    });
  });
  return domainToSessions;
}

export function indexNodes(transitions) {
  const byDomain = new Map();
  const byId = new Map();
  const rank = new Map();
  [...transitions.nodes]
    .sort((a, b) => b.count - a.count)
    .forEach((n, i) => rank.set(n.id, i + 1));
  transitions.nodes.forEach((n) => {
    byDomain.set(n.domain, n);
    byId.set(n.id, n);
  });
  const totalQueries = d3.sum(transitions.nodes, (n) => n.count);
  const maxShare = (d3.max(transitions.nodes, (n) => n.count) || 0) / Math.max(1, totalQueries);
  return { byDomain, byId, rank, totalQueries, maxShare };
}
