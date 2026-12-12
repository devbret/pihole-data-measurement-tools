import { ALL_CLIENTS } from "./config.js";
import { readFilters } from "./filters.js";
import { state } from "./state.js";

const getId = (x) => (typeof x === "object" ? x.id : x);

const cloneLinks = (links) =>
  links.map((l) => ({
    source: getId(l.source),
    target: getId(l.target),
    value: l.value,
  }));

export function getActiveTransitions(transitions, byClient, client) {
  if (client !== ALL_CLIENTS && byClient) {
    const edges = byClient[client] || [];

    const domainToId = new Map(transitions.nodes.map((n) => [n.domain, n.id]));

    const links = edges
      .map((e) => ({
        source: domainToId.get(e.source),
        target: domainToId.get(e.target),
        value: e.value,
      }))
      .filter((e) => e.source != null && e.target != null);

    return { nodes: transitions.nodes, links };
  }
  return transitions;
}

function weightedDegree(links) {
  const degree = new Map();
  links.forEach((l) => {
    degree.set(l.source, (degree.get(l.source) || 0) + l.value);
    degree.set(l.target, (degree.get(l.target) || 0) + l.value);
  });
  return degree;
}

function keepOnly(nodes, links, keep) {
  return {
    nodes: nodes.filter((n) => keep.has(n.id)),
    links: links.filter((l) => keep.has(l.source) && keep.has(l.target)),
  };
}

function filterBySearch(nodes, links, query) {
  const matches = new Set(
    nodes.filter((n) => n.domain.includes(query)).map((n) => n.id)
  );
  const neighbors = new Set();
  links.forEach((l) => {
    if (matches.has(l.source) || matches.has(l.target)) {
      neighbors.add(l.source);
      neighbors.add(l.target);
    }
  });
  return keepOnly(nodes, links, new Set([...matches, ...neighbors]));
}

function filterByFocus(nodes, links, focusNodeId) {
  const keep = new Set([focusNodeId]);
  links.forEach((l) => {
    if (l.source === focusNodeId || l.target === focusNodeId) {
      keep.add(l.source);
      keep.add(l.target);
    }
  });
  return keepOnly(nodes, links, keep);
}

function limitNodes(nodes, links, degree, maxNodes) {
  nodes.sort((a, b) => (degree.get(b.id) || 0) - (degree.get(a.id) || 0));
  const top = nodes.slice(0, maxNodes);
  return keepOnly(top, links, new Set(top.map((n) => n.id)));
}

function annotateNodes(nodes, links, degree) {
  const inW = new Map(),
    outW = new Map();
  links.forEach((l) => {
    outW.set(l.source, (outW.get(l.source) || 0) + l.value);
    inW.set(l.target, (inW.get(l.target) || 0) + l.value);
  });

  nodes.forEach((n) => {
    n.in = inW.get(n.id) || 0;
    n.out = outW.get(n.id) || 0;
    n.balance = (n.out - n.in) / Math.max(1, n.in + n.out);
    n.degree = degree.get(n.id) || 0;
  });
}

export function buildGraph(
  transitions,
  byClient,
  { client, minEdge, maxNodes, query, focusNodeId }
) {
  const active = getActiveTransitions(transitions, byClient, client);

  let links = cloneLinks(active.links || transitions.links).filter(
    (l) => l.value >= minEdge
  );

  const degree = weightedDegree(links);

  let nodes = transitions.nodes
    .map((n) => ({ ...n }))
    .filter((n) => degree.has(n.id));

  if (query) {
    ({ nodes, links } = filterBySearch(nodes, links, query));
  }

  if (focusNodeId != null) {
    ({ nodes, links } = filterByFocus(nodes, links, focusNodeId));
  }

  ({ nodes, links } = limitNodes(nodes, links, degree, maxNodes));

  annotateNodes(nodes, links, degree);

  return { nodes, links };
}

export function currentGraph(ctx) {
  return buildGraph(ctx.transitions, ctx.byClient, {
    ...readFilters(),
    focusNodeId: state.focusNodeId,
  });
}
