import { esc, fmtCompact, fmtDay, fmtDuration, fmtInt } from "./format.js";
import { summarizeSessions } from "./stats.js";

export function renderHeaderStats(el, subEl, { transitions, sessions, clients }) {
  const totalQueries = d3.sum(transitions.nodes, (d) => d.count);
  const summary = summarizeSessions(sessions);

  const pills = [
    ["Domains", fmtInt(transitions.nodes.length)],
    ["Transitions", fmtInt(transitions.links.length)],
    ["Queries", fmtCompact(totalQueries), fmtInt(totalQueries)],
    ["Clients", fmtInt(clients.length)],
    ["Sessions", fmtInt(sessions.length)],
  ];
  if (summary) {
    pills.push(["Median session", fmtDuration(summary.medianDuration)]);
    const days = Math.max(1, Math.round((summary.last - summary.first) / 864e5));
    subEl.textContent = `${fmtDay(summary.first)} – ${fmtDay(summary.last)} · ${days} days of sessions · ${(
      sessions.length / days
    ).toFixed(1)} sessions/day`;
  }

  el.innerHTML = pills
    .map(
      ([label, value, title]) =>
        `<div class="stat-pill" title="${esc(title ?? value)}"><span>${esc(label)}</span><b>${esc(value)}</b></div>`
    )
    .join("");
}
