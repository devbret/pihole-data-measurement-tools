import { escapeHtml, fmt, shortHour } from "./format.js";

export const RANKINGS = {
  busiest: {
    label: "Busiest",
    note: "Hours with the most queries.",
    pick: (hours) => hours.filter((h) => !h.missing),
    sort: (h) => h.queries,
  },
  slowest: {
    label: "Slowest upstream",
    note: "Highest 95th-percentile upstream reply time, among hours with at least 20 forwarded queries.",
    pick: (hours) => hours.filter((h) => h.forwarded >= 20 && h.upstream_p95_ms != null),
    sort: (h) => h.upstream_p95_ms,
  },
  blocked: {
    label: "Most blocked",
    note: "Highest share of blocked queries, among hours with at least 50 queries.",
    pick: (hours) => hours.filter((h) => h.queries >= 50),
    sort: (h) => h.blocked_pct,
  },
  failures: {
    label: "Most failures",
    note: "Hours with the most SERVFAIL, REFUSED or NOTIMP replies.",
    pick: (hours) => hours.filter((h) => h.failed > 0),
    sort: (h) => h.failed,
  },
  quiet: {
    label: "Quietest",
    note: "Hours with the fewest queries, ignoring hours with no data at all.",
    pick: (hours) => hours.filter((h) => !h.missing),
    sort: (h) => -h.queries,
  },
};

export function renderRankings(el, hours, key, { pinned, onPick }) {
  const rank = RANKINGS[key];
  const rows = d3.sort(rank.pick(hours), (a, b) => d3.descending(rank.sort(a), rank.sort(b))).slice(0, 12);
  const maxQ = d3.max(rows, (h) => h.queries) || 1;

  if (!rows.length) {
    el.innerHTML = `<p class="muted">${escapeHtml(rank.note)} None in this range.</p>`;
    return;
  }

  el.innerHTML = `
    <p class="muted rank-note">${escapeHtml(rank.note)}</p>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr>
          <th>Hour</th>
          <th class="bar-col">Queries</th>
          <th class="num">Blocked</th>
          <th class="num">Cached</th>
          <th class="num">Clients</th>
          <th class="num">Upstream p95</th>
          <th class="num">Failures</th>
          <th>Top domain</th>
        </tr></thead>
        <tbody>${rows
          .map(
            (h) => `<tr data-t="${h.t}" tabindex="0" class="${pinned && pinned.t === h.t ? "is-pinned" : ""}">
              <th>${shortHour(h.date)}</th>
              <td class="bar-col"><div class="bar-wrap"><span class="num">${fmt.int(h.queries)}</span><div class="inline-bar"><span style="width:${(h.queries / maxQ) * 100}%"></span></div></div></td>
              <td class="num">${fmt.pct(h.blocked_pct)}</td>
              <td class="num">${fmt.pct(h.cached_pct)}</td>
              <td class="num">${fmt.int(h.clients)}</td>
              <td class="num">${fmt.ms(h.upstream_p95_ms)}</td>
              <td class="num">${fmt.int(h.failed)}</td>
              <td class="domain-cell" title="${h.top_domain ? escapeHtml(h.top_domain[0]) : ""}">${h.top_domain ? escapeHtml(h.top_domain[0]) : "–"}</td>
            </tr>`,
          )
          .join("")}</tbody>
      </table>
    </div>`;

  const byT = new Map(rows.map((h) => [String(h.t), h]));
  el.querySelectorAll("tbody tr").forEach((tr) => {
    const pick = () => onPick(byT.get(tr.dataset.t));
    tr.addEventListener("click", pick);
    tr.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        pick();
      }
    });
  });
}
