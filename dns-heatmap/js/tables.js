import { DAYS } from "./config.js";
import { escapeHtml, fmt, slotRange } from "./format.js";

export function renderDayTable(el, data, onHoverDay) {
  const hourly = data.resolutions["60"];
  const rows = DAYS.map((day) => {
    const r = data.days.get(day);
    const occ = data.occ[day] || 0;
    const peak = d3.greatest(
      d3.range(24).map((slot) => ({ slot, count: hourly.cells.get(`${day}|${slot}`)?.count || 0 })),
      (d) => d.count,
    );
    return {
      day,
      occ,
      count: r?.count || 0,
      avg: r && occ ? r.count / occ : 0,
      blockedPct: r?.count ? (r.blocked / r.count) * 100 : null,
      clients: r?.clients || 0,
      domains: r?.domains || 0,
      reply: r?.avg_reply_ms ?? null,
      peak: peak && peak.count ? slotRange(peak.slot, 60) : "–",
      top: r?.top_domains?.[0]?.[0] || "–",
    };
  });
  const maxAvg = d3.max(rows, (r) => r.avg) || 1;

  el.innerHTML = `
    <table class="data-table">
      <thead>
        <tr>
          <th scope="col">Weekday</th>
          <th scope="col" class="num">Days</th>
          <th scope="col" class="num">Queries</th>
          <th scope="col" class="avg-col">Avg / day</th>
          <th scope="col" class="num">Blocked</th>
          <th scope="col" class="num">Clients</th>
          <th scope="col" class="num">Domains</th>
          <th scope="col" class="num">Avg reply</th>
          <th scope="col">Peak hour</th>
          <th scope="col">Top domain</th>
        </tr>
      </thead>
      <tbody>${rows
        .map(
          (r) => `<tr data-day="${r.day}">
            <th scope="row">${r.day}</th>
            <td class="num">${r.occ}</td>
            <td class="num">${fmt.int(r.count)}</td>
            <td class="avg-col"><div class="avg-wrap"><div class="inline-bar"><span style="width:${(r.avg / maxAvg) * 100}%"></span></div><span class="num">${fmt.int(r.avg)}</span></div></td>
            <td class="num">${r.blockedPct == null ? "–" : fmt.pct(r.blockedPct)}</td>
            <td class="num">${fmt.int(r.clients)}</td>
            <td class="num">${fmt.int(r.domains)}</td>
            <td class="num">${r.reply == null ? "–" : fmt.ms(r.reply)}</td>
            <td class="nowrap">${r.peak}</td>
            <td class="domain-cell" title="${escapeHtml(r.top)}">${escapeHtml(r.top)}</td>
          </tr>`,
        )
        .join("")}</tbody>
    </table>`;

  el.querySelectorAll("tbody tr").forEach((tr) => {
    tr.addEventListener("mouseenter", () => onHoverDay(tr.dataset.day));
    tr.addEventListener("mouseleave", () => onHoverDay(null));
  });
}

export function renderTopDomains(el, data) {
  const { top_domains: top, total } = data.meta;
  const max = top[0]?.[1] || 1;
  el.innerHTML = `<ol class="domain-list domain-list-large">${top
    .map(
      ([name, count]) => `<li>
        <div class="domain-row"><span class="domain-name" title="${escapeHtml(name)}">${escapeHtml(name)}</span><span class="domain-count">${fmt.int(count)}<span class="muted"> · ${fmt.pct((count / total) * 100)}</span></span></div>
        <div class="domain-bar"><span style="width:${(count / max) * 100}%"></span></div>
      </li>`,
    )
    .join("")}</ol>
    <p class="muted hint">Share of all ${fmt.int(total)} queries. ${fmt.int(data.meta.unique_domains)} distinct domains were requested in total.</p>`;
}
