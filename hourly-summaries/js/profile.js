import { OUTCOMES } from "./config.js";
import { fmt, hodLabel, share } from "./format.js";
import { swatchRow } from "./tooltip.js";

const MARGIN = { top: 22, right: 8, bottom: 26, left: 48 };
const MIN_HEIGHT = 280;

function profileRows(hours) {
  const active = hours.filter((h) => !h.missing);
  return d3.range(24).map((hod) => {
    const group = active.filter((h) => h.hod === hod);
    const row = { hod, n: group.length, queries: d3.mean(group, (h) => h.queries) || 0 };
    OUTCOMES.forEach((o) => (row[o.key] = d3.mean(group, (h) => h[o.key]) || 0));
    row.upstream = d3.median(group, (h) => h.upstream_median_ms);
    return row;
  });
}

function tooltipHtml(row) {
  return `
    <div class="tt-title">${hodLabel(row.hod)}</div>
    <div class="tt-value">${fmt.dec(row.queries)}<span class="tt-unit">queries on average</span></div>
    <dl class="tt-facts">${OUTCOMES.map((o) => swatchRow(o.color, o.label, `${fmt.dec(row[o.key])} <span class="muted">${fmt.pct(share(row[o.key], row.queries))}</span>`)).join("")}</dl>
    <dl class="tt-facts tt-extra">
      <dt>Upstream median</dt><dd>${fmt.ms(row.upstream)}</dd>
      <dt>Hours sampled</dt><dd>${fmt.int(row.n)}</dd>
    </dl>`;
}

export function renderProfile(el, hours, tooltip) {
  const rows = profileRows(hours);
  const w = Math.max(300, el.clientWidth);
  const innerW = w - MARGIN.left - MARGIN.right;
  const height = Math.max(MIN_HEIGHT, el.clientHeight);
  const innerH = height - MARGIN.top - MARGIN.bottom;
  const svg = d3.select(el).selectAll("svg").data([null]).join("svg").attr("class", "chart-svg").attr("width", w).attr("height", height);
  svg.selectAll("*").remove();
  const g = svg.append("g").attr("transform", `translate(${MARGIN.left},${MARGIN.top})`);

  const x = d3.scaleBand().domain(d3.range(24)).range([0, innerW]).paddingInner(0.22).paddingOuter(0.05);
  const y = d3
    .scaleLinear()
    .domain([0, d3.max(rows, (r) => r.queries) || 1])
    .nice()
    .range([innerH, 0]);

  g.append("g")
    .attr("class", "grid")
    .selectAll("line")
    .data(y.ticks(5))
    .join("line")
    .attr("x1", 0)
    .attr("x2", innerW)
    .attr("y1", (v) => y(v))
    .attr("y2", (v) => y(v));
  g.append("g")
    .attr("class", "axis y-axis")
    .call(d3.axisLeft(y).ticks(5).tickFormat(fmt.compact).tickSize(0).tickPadding(8))
    .call((s) => s.select(".domain").remove());
  g.append("text").attr("class", "axis-title").attr("x", -MARGIN.left + 4).attr("y", -10).text("Average queries per hour");

  const stacked = d3.stack().keys(OUTCOMES.map((o) => o.key))(rows);
  g.append("g")
    .selectAll("g")
    .data(stacked)
    .join("g")
    .style("fill", (d, i) => OUTCOMES[i].color)
    .selectAll("rect")
    .data((d) => d)
    .join("rect")
    .attr("class", "bar-seg")
    .attr("x", (p) => x(p.data.hod))
    .attr("width", x.bandwidth())
    .attr("y", (p) => y(p[1]))
    .attr("height", (p) => Math.max(0, y(p[0]) - y(p[1])));

  const peak = d3.greatest(rows, (r) => r.queries);
  if (peak && peak.queries) {
    g.append("text")
      .attr("class", "bar-label")
      .attr("x", x(peak.hod) + x.bandwidth() / 2)
      .attr("y", y(peak.queries) - 6)
      .attr("text-anchor", "middle")
      .text(fmt.compact(peak.queries));
  }

  g.append("g")
    .attr("class", "axis x-axis")
    .attr("transform", `translate(0,${innerH})`)
    .call(
      d3
        .axisBottom(x)
        .tickValues(d3.range(0, 24, innerW < 520 ? 3 : 2))
        .tickFormat((h) => `${String(h).padStart(2, "0")}h`)
        .tickSizeOuter(0),
    );

  g.append("g")
    .selectAll("rect")
    .data(rows)
    .join("rect")
    .attr("class", "bar-hit")
    .attr("x", (r) => x(r.hod) - (x.step() - x.bandwidth()) / 2)
    .attr("width", x.step())
    .attr("height", innerH)
    .on("pointermove", function (event, r) {
      d3.select(this).classed("is-active", true);
      tooltip.show(tooltipHtml(r), { x: event.clientX, y: event.clientY });
    })
    .on("pointerleave", function () {
      d3.select(this).classed("is-active", false);
      tooltip.hide();
    });
}
