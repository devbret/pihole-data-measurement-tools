import { escapeHtml, formatCount, formatRatio, formatShare } from "./format.js";

export function renderTiles(element, summary) {
  const { top } = summary;
  const tiles = [
    { label: "Blocked queries", value: formatCount(summary.total), sub: "across all domains" },
    { label: "Unique domains", value: formatCount(summary.unique), sub: `${formatCount(summary.singletons)} blocked only once` },
    { label: "Most blocked", value: escapeHtml(top.domain), sub: `${formatCount(top.count)} queries · ${formatShare(top.share)}`, text: true },
    { label: "Top 10 share", value: formatShare(summary.top10Share), sub: "of all blocked queries" },
    { label: "80% of blocks from", value: formatCount(summary.domainsFor80), sub: `domains (${formatShare(summary.domainsFor80 / summary.unique)} of them)` },
    { label: "Per domain", value: formatCount(summary.median), sub: `median · mean ${d3.format(",.1f")(summary.mean)}` },
  ];

  element.innerHTML = tiles
    .map(
      (t) => `
      <div class="tile">
        <div class="tile-label">${t.label}</div>
        <div class="tile-value${t.text ? " is-text" : ""}" title="${t.value}">${t.value}</div>
        <div class="tile-sub">${t.sub}</div>
      </div>`
    )
    .join("");
}

export function renderDetails(element, entry, { summary, suffixGroup, inCloud, onFocus, onClear }) {
  if (!entry) {
    element.innerHTML = `
      <h2>Domain details</h2>
      <p class="details-empty">Click a word in the cloud, a bar, or a table row to see how that domain compares with the rest.</p>`;
    return;
  }

  const vsMedian = summary.median > 0 ? entry.count / summary.median : 0;
  const vsTop = entry.count / summary.top.count;
  const suffixShare = suffixGroup ? entry.count / suffixGroup.count : 0;

  element.innerHTML = `
    <div class="panel-head">
      <div>
        <p class="panel-note">Rank #${formatCount(entry.rank)} of ${formatCount(summary.unique)}</p>
        <h2>${escapeHtml(entry.domain)}</h2>
      </div>
      <div class="details-actions">
        <button type="button" data-action="focus" ${inCloud ? "" : "disabled"}>Zoom to</button>
        <button type="button" data-action="clear" aria-label="Clear selection">✕</button>
      </div>
    </div>
    <dl class="details-grid">
      <div><dt>Blocked queries</dt><dd>${formatCount(entry.count)}</dd></div>
      <div><dt>Share of all blocks</dt><dd>${formatShare(entry.share)}</dd></div>
      <div><dt>Top ${formatCount(entry.rank)} together</dt><dd>${formatShare(entry.cumulative)}</dd></div>
      <div><dt>Busier than</dt><dd>${formatShare(entry.percentile)} of domains</dd></div>
      <div><dt>vs. median domain</dt><dd>${formatRatio(vsMedian)}</dd></div>
      <div><dt>vs. most blocked</dt><dd>${formatShare(vsTop)}</dd></div>
      <div><dt>Suffix</dt><dd>${escapeHtml(entry.suffix)}</dd></div>
      <div><dt>Share of ${escapeHtml(entry.suffix)} blocks</dt><dd>${formatShare(suffixShare)}</dd></div>
    </dl>
    <div class="panel-note">Share of all blocked queries</div>
    <div class="details-meter"><span style="width:${Math.max(0.5, entry.share * 100)}%"></span></div>
    <p class="details-note">${
      inCloud
        ? "Highlighted in the word cloud."
        : "Not shown in the cloud with the current filters, word limit or available space."
    }</p>`;

  element.querySelector('[data-action="focus"]').addEventListener("click", onFocus);
  element.querySelector('[data-action="clear"]').addEventListener("click", onClear);
}

export function renderTable(body, rows, { selected, maxShare, onSelect }) {
  if (rows.length === 0) {
    body.innerHTML = `<tr class="empty-row"><td colspan="4">No domains match.</td></tr>`;
    return;
  }

  body.innerHTML = rows
    .map(
      (d) => `
      <tr data-domain="${escapeHtml(d.domain)}"${d.domain === selected ? ' class="is-selected"' : ""}>
        <td class="num">${d.rank}</td>
        <td class="domain">${escapeHtml(d.domain)}</td>
        <td class="num">${formatCount(d.count)}</td>
        <td class="num"><div class="share-cell">${formatShare(d.share)}<div class="share-bar"><span style="width:${(d.share / maxShare) * 100}%"></span></div></div></td>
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
