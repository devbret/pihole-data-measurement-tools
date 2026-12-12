import { escapeHtml, formatCount, formatDate, formatDuration, formatShare, plural } from "./format.js";

function tile(label, value, sub, isText = false, title = "") {
  return `
    <div class="tile">
      <div class="tile-label">${label}</div>
      <div class="tile-value${isText ? " is-text" : ""}"${title ? ` title="${escapeHtml(title)}"` : ""}>${value}</div>
      <div class="tile-sub">${sub}</div>
    </div>`;
}

export function renderTiles(element, model) {
  const { root, nodes, report, maxDepth } = model;
  const s = root.stats;
  const [cached, forwarded, blocked] = s.outcomes;
  const busiest = nodes.reduce((best, d) => (d.own > (best ? best.own : 0) ? d : best), null);
  const topClient = s.topClients[0];
  const leaves = nodes.filter((d) => !d.allChildren).length;

  element.innerHTML = [
    tile("Queries", formatCount(s.n), `${formatShare(report.source.matched / report.source.rows)} of ${formatCount(report.source.rows)} rows logged`),
    tile("Hostnames", formatCount(root.hosts), `${plural(nodes.length, "node")} · ${plural(maxDepth, "level")} deep · ${formatCount(leaves)} leaves`),
    tile("Clients", formatCount(s.clients), topClient ? `top ${escapeHtml(topClient[0])} sent ${formatShare(topClient[1] / s.n)}` : ""),
    tile("Cached", formatShare(cached / s.n), `${formatShare(forwarded / s.n)} forwarded upstream`),
    tile("Blocked", formatShare(blocked / s.n), `${formatCount(blocked)} queries blocked`),
    tile("Upstream median", formatDuration(s.upstream?.median), s.upstream ? `p95 ${formatDuration(s.upstream.p95)} · ${formatCount(s.upstream.n)} replies` : "never forwarded"),
    busiest
      ? tile("Busiest hostname", escapeHtml(busiest.id), `${formatCount(busiest.own)} direct queries (${formatShare(busiest.own / s.n)})`, true, busiest.id)
      : "",
    tile("Active days", formatCount(s.activeDays), `${formatDate(s.first)} – ${formatDate(s.last)}`),
  ].join("");
}
