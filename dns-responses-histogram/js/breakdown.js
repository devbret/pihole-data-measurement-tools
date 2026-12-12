import { SOURCE_BY_KEY, seriesColor } from "./config.js";
import { duration, escapeHtml, fmt } from "./format.js";

export const TABS = {
  source: { name: "Answered by", note: "How each query was answered. The gap between cache and upstream drives the whole distribution.", mix: false },
  status: { name: "Status", note: "Pi-hole's detailed status codes.", mix: false },
  upstream: { name: "Upstream server", note: "Forwarded queries only, grouped by the resolver that answered them.", mix: false },
  query_type: { name: "Record type", note: "Types with a high cache share answer faster on average.", mix: true },
  reply_type: { name: "Reply type", note: "What the answer contained. SERVFAIL and empty replies often sit in the slow tail.", mix: true },
  client: { name: "Client", note: "The busiest clients on the network.", mix: true },
};

const COLUMNS = [
  { key: "label", label: "", type: "name" },
  { key: "total", label: "Queries", type: "int" },
  { key: "share", label: "Share", type: "share" },
  { key: "cachePct", label: "From cache", type: "pct", mix: true },
  { key: "blockedPct", label: "Blocked", type: "pct", mix: true },
  { key: "p50", label: "Median", type: "ms" },
  { key: "p90", label: "p90", type: "ms" },
  { key: "p99", label: "p99", type: "ms" },
  { key: "max", label: "Max", type: "ms" },
  { key: "spread", label: "Spread", type: "strip" },
];

const STRIP_W = 170;
const STRIP_H = 18;

function strip(r, sx) {
  if (r.p50 == null) return "";
  const y = STRIP_H / 2;
  return `<svg class="strip" width="${STRIP_W}" height="${STRIP_H}" viewBox="0 0 ${STRIP_W} ${STRIP_H}" aria-label="Median ${duration(r.p50)}, p90 ${duration(r.p90)}, p99 ${duration(r.p99)}, max ${duration(r.max)}">
    <line class="strip-track" x1="0" x2="${STRIP_W}" y1="${y}" y2="${y}"></line>
    <line class="strip-tail" x1="${sx(r.p90)}" x2="${sx(r.p99)}" y1="${y}" y2="${y}"></line>
    <rect class="strip-body" x="${sx(r.p50)}" y="${y - 4}" width="${Math.max(2, sx(r.p90) - sx(r.p50))}" height="8" rx="3"></rect>
    <circle class="strip-max" cx="${sx(r.max)}" cy="${y}" r="3"></circle>
    <circle class="strip-mid" cx="${sx(r.p50)}" cy="${y}" r="4"></circle>
  </svg>`;
}

function nameCell(tab, r) {
  if (tab === "source") {
    const s = SOURCE_BY_KEY[r.key];
    return `<span class="key"><span class="key-dot" style="background:${seriesColor(r.key)}"></span>${escapeHtml(s ? s.label : r.label)}</span>`;
  }
  if (tab === "status") return `${escapeHtml(r.label)} <span class="code">${escapeHtml(r.key)}</span>`;
  return escapeHtml(r.label);
}

function cell(col, r, tab, sx) {
  switch (col.type) {
    case "name":
      return `<th scope="row" class="name-cell" title="${escapeHtml(r.label)}">${nameCell(tab, r)}</th>`;
    case "int":
      return `<td class="num">${fmt.int(r.total)}</td>`;
    case "share":
      return `<td class="share-col"><div class="avg-wrap"><span class="num">${fmt.pct(r.share * 100)}</span><span class="inline-bar"><span style="width:${(r.share / r.maxShare) * 100}%"></span></span></div></td>`;
    case "pct":
      return `<td class="num">${fmt.pct(r[col.key] * 100)}</td>`;
    case "ms":
      return `<td class="num">${duration(r[col.key])}</td>`;
    case "strip":
      return `<td>${strip(r, sx)}</td>`;
    default:
      return "<td></td>";
  }
}

export function renderBreakdown(el, noteEl, data, state, onSort) {
  const tab = state.breakdown;
  const conf = TABS[tab];
  const raw = data.breakdowns[tab] || [];
  const denominator = tab === "upstream" ? d3.sum(raw, (r) => r.total) : data.meta.total;
  const rows = raw.map((r) => ({
    ...r,
    share: denominator ? r.total / denominator : 0,
    cachePct: r.total ? r.cache / r.total : 0,
    blockedPct: r.total ? r.blocked / r.total : 0,
  }));
  const maxShare = d3.max(rows, (r) => r.share) || 1;
  rows.forEach((r) => (r.maxShare = maxShare));

  const { key, dir } = state.sort;
  const sortKey = key === "share" ? "total" : key;
  rows.sort((a, b) => {
    const av = a[sortKey];
    const bv = b[sortKey];
    const cmp = typeof av === "string" ? av.localeCompare(bv) : (av ?? -Infinity) - (bv ?? -Infinity);
    return dir === "asc" ? cmp : -cmp;
  });

  const lo = Math.max(1e-3, d3.min(rows, (r) => r.p50) || 1e-3);
  const hi = d3.max(rows, (r) => r.max) || 1;
  const sx = d3.scaleLog().domain([lo * 0.8, hi * 1.2]).range([5, STRIP_W - 5]).clamp(true);

  const cols = COLUMNS.filter((c) => !c.mix || conf.mix);
  const head = cols
    .map((c) => {
      const label = c.type === "name" ? conf.name : c.label;
      if (c.type === "strip") {
        return `<th scope="col" class="strip-head"><span class="strip-legend"><span class="sl-mid"></span>median <span class="sl-body"></span>to p90 <span class="sl-tail"></span>to p99 <span class="sl-max"></span>max</span></th>`;
      }
      const active = key === c.key;
      const aria = active ? (dir === "asc" ? "ascending" : "descending") : "none";
      return `<th scope="col" class="${c.type === "name" ? "" : "num"}" aria-sort="${aria}"><button type="button" class="sort" data-key="${c.key}">${label}${active ? (dir === "asc" ? " ↑" : " ↓") : ""}</button></th>`;
    })
    .join("");

  const body = rows.map((r) => `<tr>${cols.map((c) => cell(c, r, tab, sx)).join("")}</tr>`).join("");
  el.innerHTML = rows.length
    ? `<table class="data-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`
    : `<p class="muted">No data.</p>`;
  noteEl.textContent = `${conf.note} Spread uses a log scale from ${duration(sx.domain()[0])} to ${duration(sx.domain()[1])}.`;

  el.querySelectorAll("button.sort").forEach((b) =>
    b.addEventListener("click", () => {
      const k = b.dataset.key;
      onSort(k === key ? { key: k, dir: dir === "asc" ? "desc" : "asc" } : { key: k, dir: k === "label" ? "asc" : "desc" });
    }),
  );
}
