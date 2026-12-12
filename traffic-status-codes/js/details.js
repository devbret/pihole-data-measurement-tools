import { GROUPS } from "./config.js";
import {
  escapeHtml,
  formatAverage,
  formatCount,
  formatDuration,
  formatHour,
  formatHourRange,
  formatShare,
  formatTimestamp,
} from "./format.js";
import { hideTooltip, moveTooltip, rows, showTooltip } from "./tooltip.js";

function barList(title, items, total, color) {
  if (!items.length) return "";
  const max = items[0].count;
  const lines = items
    .map(
      (item) => `<li>
        <span class="bar-label" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</span>
        <span class="bar-track"><i style="width:${(item.count / max) * 100}%;background:${color}"></i></span>
        <span class="bar-value">${formatCount(item.count)}</span>
        <span class="bar-share">${formatShare(item.count / total)}</span>
      </li>`,
    )
    .join("");
  return `<section class="bar-list"><h3>${title}</h3><ol>${lines}</ol></section>`;
}

function stat(label, value) {
  return `<div class="mini-stat"><dt>${label}</dt><dd>${value}</dd></div>`;
}

function drawHourly(el, status, data) {
  const width = Math.max(280, el.clientWidth);
  const height = 150;
  const margin = { top: 10, right: 34, bottom: 22, left: 40 };
  const hours = data.buckets.hour;
  const values = status.hourly.map((n, i) => ({
    hour: i,
    avg: n / hours[i].divisor,
    count: n,
    share: hours[i].total ? n / hours[i].total : 0,
  }));

  const x = d3.scaleBand().domain(d3.range(24)).range([margin.left, width - margin.right]).padding(0.15);
  const y = d3.scaleLinear().domain([0, d3.max(values, (v) => v.avg) || 1]).nice().range([height - margin.bottom, margin.top]);
  const y2 = d3.scaleLinear().domain([0, d3.max(values, (v) => v.share) || 1]).nice().range([height - margin.bottom, margin.top]);

  const svg = d3.select(el).append("svg").attr("viewBox", [0, 0, width, height]).attr("width", width).attr("height", height);
  svg
    .append("g")
    .attr("class", "grid")
    .attr("transform", `translate(${margin.left},0)`)
    .call(d3.axisLeft(y).ticks(4).tickSize(-(width - margin.left - margin.right)).tickFormat(""))
    .call((g) => g.select(".domain").remove());
  svg
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(${margin.left},0)`)
    .call(d3.axisLeft(y).ticks(4, "~s").tickSizeOuter(0))
    .call((g) => g.select(".domain").remove());
  svg
    .append("g")
    .attr("class", "axis axis-rate")
    .attr("transform", `translate(${width - margin.right},0)`)
    .call(d3.axisRight(y2).ticks(4, ".0%").tickSizeOuter(0))
    .call((g) => g.select(".domain").remove());
  svg
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${height - margin.bottom})`)
    .call(d3.axisBottom(x).tickValues([0, 3, 6, 9, 12, 15, 18, 21]).tickFormat((h) => String(h).padStart(2, "0")).tickSizeOuter(0));

  svg
    .append("g")
    .attr("fill", status.color)
    .selectAll("rect")
    .data(values)
    .join("rect")
    .attr("class", "mini-bar")
    .attr("x", (v) => x(v.hour))
    .attr("width", x.bandwidth())
    .attr("y", (v) => y(v.avg))
    .attr("height", (v) => y(0) - y(v.avg))
    .on("mouseenter mousemove", (e, v) => {
      showTooltip(
        e,
        rows(formatHourRange(v.hour), [
          ["Per day", formatAverage(v.avg)],
          ["Total", formatCount(v.count)],
          ["Share of hour", formatShare(v.share)],
        ]),
      );
      moveTooltip(e);
    })
    .on("mouseleave", hideTooltip);

  svg
    .append("path")
    .datum(values)
    .attr("class", "share-line")
    .attr("d", d3.line().x((v) => x(v.hour) + x.bandwidth() / 2).y((v) => y2(v.share)).curve(d3.curveMonotoneX));
}

function drawDaily(el, status, data) {
  const width = Math.max(280, el.clientWidth);
  const height = 90;
  const margin = { top: 8, right: 8, bottom: 20, left: 40 };
  const days = data.buckets.day;
  const values = days.map((d, i) => ({ date: d.date, count: status.daily[i], share: d.total ? status.daily[i] / d.total : 0 }));
  if (values.length < 2) return;

  const x = d3.scaleTime().domain(d3.extent(values, (v) => v.date)).range([margin.left, width - margin.right]);
  const y = d3.scaleLinear().domain([0, d3.max(values, (v) => v.count) || 1]).nice().range([height - margin.bottom, margin.top]);
  const svg = d3.select(el).append("svg").attr("viewBox", [0, 0, width, height]).attr("width", width).attr("height", height);

  svg
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(${margin.left},0)`)
    .call(d3.axisLeft(y).ticks(3, "~s").tickSizeOuter(0))
    .call((g) => g.select(".domain").remove());
  svg
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${height - margin.bottom})`)
    .call(d3.axisBottom(x).ticks(Math.max(2, Math.floor(width / 90))).tickFormat(d3.timeFormat("%b %-d")).tickSizeOuter(0));

  svg
    .append("path")
    .datum(values)
    .attr("fill", status.color)
    .attr("fill-opacity", 0.22)
    .attr("d", d3.area().x((v) => x(v.date)).y0(y(0)).y1((v) => y(v.count)).curve(d3.curveMonotoneX));
  svg
    .append("path")
    .datum(values)
    .attr("fill", "none")
    .attr("stroke", status.color)
    .attr("stroke-width", 1.5)
    .attr("d", d3.line().x((v) => x(v.date)).y((v) => y(v.count)).curve(d3.curveMonotoneX));

  const focus = svg.append("circle").attr("r", 3.5).attr("fill", status.color).attr("class", "focus-dot").style("opacity", 0);
  svg
    .append("rect")
    .attr("class", "hitbox")
    .attr("x", margin.left)
    .attr("y", margin.top)
    .attr("width", width - margin.left - margin.right)
    .attr("height", height - margin.top - margin.bottom)
    .on("mousemove", (e) => {
      const [px] = d3.pointer(e);
      const date = x.invert(px);
      const v = values[Math.min(values.length - 1, d3.bisector((d) => d.date).center(values, date))];
      focus.attr("cx", x(v.date)).attr("cy", y(v.count)).style("opacity", 1);
      showTooltip(
        e,
        rows(d3.timeFormat("%a, %b %-d, %Y")(v.date), [
          ["Queries", formatCount(v.count)],
          ["Share of day", formatShare(v.share)],
        ]),
      );
    })
    .on("mouseleave", () => {
      focus.style("opacity", 0);
      hideTooltip();
    });
}

export function renderDetails(el, data, code) {
  const status = data.byCode.get(code);
  if (!status) {
    el.innerHTML = `<p class="empty">Select a status to see its details.</p>`;
    return;
  }
  const group = GROUPS[status.group];
  const peakHour = d3.maxIndex(status.hourly);
  const activeDays = status.daily.filter(Boolean).length;
  const reply = status.reply_time;

  el.innerHTML = `
    <div class="details-head" style="--accent:${status.color}">
      <span class="code-pill code-pill-lg" style="--pill:${status.color}">${status.code}</span>
      <div>
        <h2>${status.label}</h2>
        <p class="panel-note">${status.description}</p>
      </div>
      <span class="group-tag group-${status.group}">${group.label}</span>
    </div>
    <dl class="mini-stats">
      ${stat("Queries", formatCount(status.count))}
      ${stat("Share of all", formatShare(status.share))}
      ${stat("Per day", formatAverage(status.perDay))}
      ${stat("Active days", `${activeDays} / ${data.source.days}`)}
      ${stat("Peak hour", formatHour(peakHour))}
      ${stat("Domains", formatCount(status.domains))}
      ${stat("Clients", formatCount(status.clients))}
      ${stat("Median reply", reply ? formatDuration(reply.median) : "—")}
      ${stat("p95 reply", reply ? formatDuration(reply.p95) : "—")}
      ${stat("First seen", formatTimestamp(status.first))}
      ${stat("Last seen", formatTimestamp(status.last))}
    </dl>
    <section class="detail-chart">
      <h3>By hour of day <span class="muted">bars: queries per day · line: share of that hour</span></h3>
      <div id="detail-hourly"></div>
    </section>
    <section class="detail-chart">
      <h3>Daily volume</h3>
      <div id="detail-daily"></div>
    </section>
    <div class="bar-lists">
      ${barList("Top domains", status.top_domains, status.count, status.color)}
      ${barList("Top clients", status.top_clients, status.count, status.color)}
      ${barList("Query types", status.query_types, status.count, status.color)}
      ${barList("Reply types", status.reply_types, status.count, status.color)}
      ${barList("Upstream servers", status.top_upstreams, status.count, status.color)}
    </div>`;

  drawHourly(el.querySelector("#detail-hourly"), status, data);
  drawDaily(el.querySelector("#detail-daily"), status, data);
}
