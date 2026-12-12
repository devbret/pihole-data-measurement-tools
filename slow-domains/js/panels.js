import { BASES, METRICS } from "./config.js";
import { bucketLabels, slowCount } from "./data.js";
import {
  escapeHtml,
  formatCount,
  formatDate,
  formatDuration,
  formatEdge,
  formatMetric,
  formatRatio,
  formatShare,
} from "./format.js";

function tile(t) {
  return `
    <div class="tile${t.tone ? ` tile-${t.tone}` : ""}">
      <div class="tile-label">${t.label}</div>
      <div class="tile-value${t.text ? " is-text" : ""}" title="${t.title ?? t.value}">${t.value}</div>
      <div class="tile-sub">${t.sub}</div>
    </div>`;
}

export function renderTiles(element, summary) {
  const { all, upstream, top, kind, threshold } = summary;
  const local = summary.cached + summary.blocked;
  const tiles = [
    {
      label: "Queries measured",
      value: formatCount(all.n),
      sub: `${formatDate(summary.source.start)} – ${formatDate(summary.source.end)}`,
    },
    {
      label: "Answered locally",
      value: formatShare(local / all.n),
      sub: `${formatShare(summary.cached / all.n)} cache · ${formatShare(summary.blocked / all.n)} blocked`,
    },
    upstream
      ? {
          label: "Upstream median",
          value: formatDuration(upstream.median),
          sub: `p95 ${formatDuration(upstream.p95)} · p99 ${formatDuration(upstream.p99)}`,
        }
      : { label: "Upstream median", value: "—", sub: "no forwarded queries" },
    {
      label: `Slow upstream (> ${formatEdge(threshold)})`,
      value: formatCount(summary.upstreamSlow),
      sub: upstream ? `${formatShare(summary.upstreamSlow / upstream.n)} of ${formatCount(upstream.n)} forwarded` : "",
      tone: "warm",
    },
    {
      label: "Time spent waiting",
      value: formatDuration(all.total),
      sub: upstream ? `${formatShare(upstream.total / all.total)} of it on upstream replies` : "",
    },
    top
      ? {
          label: `Top by ${METRICS[summary.metric].short.toLowerCase()}`,
          value: escapeHtml(top.domain),
          sub: `${formatMetric(kind, top.value)} over ${formatCount(top.n)} queries`,
          text: true,
        }
      : { label: "Top domain", value: "—", sub: "no domains match", text: true },
    {
      label: "Domains ranked",
      value: formatCount(summary.eligible),
      sub: `of ${formatCount(summary.totalDomains)} · ${formatCount(summary.withSlow)} had a slow reply`,
    },
  ];
  element.innerHTML = tiles.map(tile).join("");
}

function miniHistogram(entry, overall, edges, threshold) {
  const width = 360;
  const height = 96;
  const pad = { top: 6, bottom: 18 };
  const buckets = bucketLabels(edges);
  const own = buckets.map((b) => entry.stats.hist[b.index] / entry.stats.n);
  const base = buckets.map((b) => overall.hist[b.index] / overall.n);
  const peak = Math.max(d3.max(own), d3.max(base)) || 1;
  const step = width / buckets.length;
  const barW = step * 0.72;
  const innerH = height - pad.top - pad.bottom;
  const y = (v) => pad.top + innerH - Math.sqrt(v / peak) * innerH;

  const bars = buckets
    .map((b, i) => {
      const top = y(own[i]);
      const h = pad.top + innerH - top;
      const slow = b.lower >= threshold;
      return h > 0.5
        ? `<rect class="${slow ? "mini-bar is-slow" : "mini-bar"}" x="${i * step + (step - barW) / 2}" y="${top}" width="${barW}" height="${h}" rx="2"><title>${formatCount(entry.stats.hist[i])} queries</title></rect>`
        : "";
    })
    .join("");
  const outline = base.map((v, i) => `${i === 0 ? "M" : "L"}${i * step + step / 2},${y(v)}`).join("");
  const thresholdX = (edges.indexOf(threshold) + 1) * step;
  const labels = [0, 3, 6, 9, 12]
    .filter((i) => i < edges.length)
    .map((i) => `<text class="mini-label" x="${(i + 1) * step}" y="${height - 4}" text-anchor="middle">${formatEdge(edges[i])}</text>`)
    .join("");

  return `
    <svg class="mini-hist" viewBox="0 0 ${width} ${height}" role="img" aria-label="Reply time distribution for ${escapeHtml(entry.domain)}">
      <line class="mini-axis" x1="0" x2="${width}" y1="${pad.top + innerH}" y2="${pad.top + innerH}" />
      ${bars}
      <path class="mini-outline" d="${outline}" />
      <line class="mini-threshold" x1="${thresholdX}" x2="${thresholdX}" y1="${pad.top}" y2="${pad.top + innerH}" />
      ${labels}
    </svg>`;
}

function rangeStrip(entry, overall) {
  const s = entry.stats;
  const lo = Math.max(1e-6, Math.min(s.median, overall.median) / 2);
  const hi = Math.max(s.max, overall.p95) * 1.5;
  const x = d3.scaleLog().domain([lo, hi]).range([0, 100]).clamp(true);
  const pos = (v) => `${x(Math.max(lo, v)).toFixed(2)}%`;
  return `
    <div class="range-strip" aria-hidden="true">
      <span class="range-track"></span>
      <span class="range-span" style="left:${pos(s.median)};width:calc(${pos(s.max)} - ${pos(s.median)})"></span>
      <span class="range-tick is-overall" style="left:${pos(overall.median)}" title="Overall median"></span>
      <span class="range-tick is-overall" style="left:${pos(overall.p95)}" title="Overall p95"></span>
      <span class="range-dot" style="left:${pos(s.median)}" title="Median"></span>
      <span class="range-dot is-p95" style="left:${pos(s.p95)}" title="p95"></span>
      <span class="range-dot is-max" style="left:${pos(s.max)}" title="Max"></span>
    </div>
    <div class="range-legend">
      <span><i class="key key-median"></i>median</span>
      <span><i class="key key-p95"></i>p95</span>
      <span><i class="key key-max"></i>max</span>
      <span><i class="key key-overall"></i>overall median / p95</span>
    </div>`;
}

export function renderDetails(element, entry, { summary, inCloud, onFocus, onClear }) {
  if (!entry) {
    element.innerHTML = `
      <h2>Domain details</h2>
      <p class="details-empty">Click a word in the cloud, a bar, a point or a table row to see that domain's reply time profile and how it compares with the rest.</p>`;
    return;
  }

  const s = entry.stats;
  const { overall, edges, threshold, basis } = summary;
  const queriesAll = entry.all.n;
  const upstreamN = entry.upstream?.n ?? 0;
  const upstreamSlow = slowCount(entry.upstream, edges, threshold);
  const vsOverall = overall.median > 0 ? s.median / overall.median : NaN;
  const metric = METRICS[summary.metric];

  element.innerHTML = `
    <div class="panel-head">
      <div>
        <p class="panel-note">Rank #${formatCount(entry.rank)} of ${formatCount(summary.eligible)} by ${metric.label.toLowerCase()} · ${BASES[basis].short}</p>
        <h2>${escapeHtml(entry.domain)}</h2>
      </div>
      <div class="details-actions">
        <button type="button" data-action="focus" ${inCloud ? "" : "disabled"}>Zoom to</button>
        <button type="button" data-action="clear" aria-label="Clear selection">✕</button>
      </div>
    </div>
    <div class="details-hero">
      <div><span class="hero-label">${metric.label}</span><span class="hero-value">${formatMetric(metric.kind, entry.value)}</span></div>
      <div><span class="hero-label">Slower than</span><span class="hero-value">${formatShare(entry.percentile)}</span><span class="hero-sub">of ranked domains</span></div>
    </div>
    <dl class="details-grid">
      <div><dt>Mean</dt><dd>${formatDuration(s.mean)}</dd></div>
      <div><dt>Median</dt><dd>${formatDuration(s.median)}</dd></div>
      <div><dt>95th percentile</dt><dd>${formatDuration(s.p95)}</dd></div>
      <div><dt>Slowest reply</dt><dd>${formatDuration(s.max)}</dd></div>
      <div><dt>Slow (> ${formatEdge(threshold)})</dt><dd>${formatCount(entry.slow)} <small>${formatShare(entry.slowShare)}</small></dd></div>
      <div><dt>Total time waited</dt><dd>${formatDuration(s.total)}</dd></div>
      <div><dt>Median vs. overall</dt><dd>${formatRatio(vsOverall)}</dd></div>
      <div><dt>Queries (${BASES[basis].short})</dt><dd>${formatCount(s.n)}</dd></div>
    </dl>
    <div class="panel-note">Median to max, log scale</div>
    ${rangeStrip(entry, overall)}
    <div class="panel-note details-section">Reply time distribution <span class="legend-inline"><i class="key key-bar"></i>this domain <i class="key key-outline"></i>overall</span></div>
    ${miniHistogram(entry, overall, edges, threshold)}
    <div class="panel-note details-section">How its queries were answered</div>
    ${answerBar(entry)}
    <dl class="details-grid details-grid-compact">
      <div><dt>All queries</dt><dd>${formatCount(queriesAll)}</dd></div>
      <div><dt>Forwarded upstream</dt><dd>${formatCount(upstreamN)}</dd></div>
      <div><dt>Upstream median</dt><dd>${entry.upstream ? formatDuration(entry.upstream.median) : "—"}</dd></div>
      <div><dt>Upstream slow</dt><dd>${entry.upstream ? `${formatCount(upstreamSlow)} <small>${formatShare(upstreamSlow / upstreamN)}</small>` : "—"}</dd></div>
      <div><dt>Hostnames</dt><dd>${formatCount(entry.hosts)}</dd></div>
      <div><dt>Clients</dt><dd>${formatCount(entry.clients)}</dd></div>
    </dl>
    <p class="details-note">${
      inCloud ? "Highlighted in the word cloud." : "Not shown in the cloud with the current filters, word limit or available space."
    }</p>`;

  element.querySelector('[data-action="focus"]').addEventListener("click", onFocus);
  element.querySelector('[data-action="clear"]').addEventListener("click", onClear);
}

function answerBar(entry) {
  const total = entry.all.n;
  const upstream = entry.upstream?.n ?? 0;
  const parts = [
    ["upstream", "Upstream", upstream],
    ["cached", "Cache", entry.cached],
    ["blocked", "Blocked", entry.blocked],
    ["other", "Other", Math.max(0, total - upstream - entry.cached - entry.blocked)],
  ].filter(([, , n]) => n > 0);
  const segments = parts
    .map(([key, label, n]) => `<span class="seg seg-${key}" style="width:${(n / total) * 100}%" title="${label}: ${formatCount(n)}"></span>`)
    .join("");
  const legend = parts
    .map(([key, label, n]) => `<span><i class="key seg-${key}"></i>${label} ${formatShare(n / total)}</span>`)
    .join("");
  return `<div class="answer-bar">${segments}</div><div class="range-legend">${legend}</div>`;
}

export function renderTable(body, rows, { selected, metric, maxValue, onSelect }) {
  if (rows.length === 0) {
    body.innerHTML = `<tr class="empty-row"><td colspan="5">No domains match.</td></tr>`;
    return;
  }
  const { kind } = METRICS[metric];

  body.innerHTML = rows
    .map(
      (d) => `
      <tr data-domain="${escapeHtml(d.domain)}"${d.domain === selected ? ' class="is-selected"' : ""}>
        <td class="num">${d.rank}</td>
        <td class="domain">${escapeHtml(d.domain)}</td>
        <td class="num">${formatCount(d.n)}</td>
        <td class="num"><div class="share-cell">${formatMetric(kind, d.value)}<div class="share-bar"><span style="width:${maxValue > 0 ? (d.value / maxValue) * 100 : 0}%"></span></div></div></td>
        <td class="num${d.slow > 0 ? " is-warm" : ""}">${d.slow > 0 ? formatShare(d.slowShare) : "—"}</td>
      </tr>`
    )
    .join("");

  body.onclick = (event) => {
    const row = event.target.closest("tr[data-domain]");
    if (row) onSelect(row.dataset.domain);
  };
}

export function scrollToSelected(body) {
  const row = body.querySelector("tr.is-selected");
  const scroller = body.closest(".table-scroll");
  if (!row || !scroller) return;
  const header = scroller.querySelector("thead")?.offsetHeight ?? 0;
  const top = row.offsetTop - header;
  const bottom = row.offsetTop + row.offsetHeight;
  if (top < scroller.scrollTop || bottom > scroller.scrollTop + scroller.clientHeight) {
    scroller.scrollTo({ top: top - scroller.clientHeight / 3, behavior: "smooth" });
  }
}

export function renderUpstreams(element, upstreams, { edges, threshold }) {
  if (upstreams.length === 0) {
    element.innerHTML = `<p class="details-empty">No queries were forwarded to an upstream resolver.</p>`;
    return;
  }
  const total = d3.sum(upstreams, (u) => u.upstream.n);
  const maxP95 = d3.max(upstreams, (u) => u.upstream.p95) || 1;
  const body = upstreams
    .map((u) => {
      const s = u.upstream;
      const slow = slowCount(s, edges, threshold);
      return `
        <tr>
          <td class="domain">${escapeHtml(u.server)}</td>
          <td class="num">${formatCount(s.n)}</td>
          <td class="num">${formatShare(s.n / total)}</td>
          <td class="num">${formatDuration(s.median)}</td>
          <td class="num">${formatDuration(s.mean)}</td>
          <td class="num">${formatDuration(s.p95)}</td>
          <td class="num">${formatDuration(s.p99)}</td>
          <td class="num">${formatDuration(s.max)}</td>
          <td class="num is-warm">${formatCount(slow)} · ${formatShare(slow / s.n)}</td>
          <td class="latency-cell">
            <div class="latency-bar">
              <span class="latency-p95" style="width:${(s.p95 / maxP95) * 100}%"></span>
              <span class="latency-median" style="width:${(s.median / maxP95) * 100}%"></span>
            </div>
          </td>
        </tr>`;
    })
    .join("");
  element.innerHTML = `
    <div class="table-scroll table-scroll-short">
      <table class="domain-table upstream-table">
        <thead>
          <tr>
            <th>Server</th>
            <th class="num">Queries</th>
            <th class="num">Share</th>
            <th class="num">Median</th>
            <th class="num">Mean</th>
            <th class="num">p95</th>
            <th class="num">p99</th>
            <th class="num">Max</th>
            <th class="num">Slow</th>
            <th>Median / p95</th>
          </tr>
        </thead>
        <tbody>${body}</tbody>
      </table>
    </div>`;
}
