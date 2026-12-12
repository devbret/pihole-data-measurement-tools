import { seriesColor } from "./data.js";
import { escapeHtml, formatCompact, formatCount, formatDate, formatShare } from "./format.js";
import { hideTooltip, moveTooltip, rows, showTooltip } from "./tooltip.js";

const ROW = 22;
const LABEL = 136;
const RIGHT = 64;
const TOP = 22;
const DAY = 864e5;

function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export function heatColor(max, linear = false) {
  const interpolate = d3.interpolateLab(cssVar("--heat-low"), cssVar("--heat-high"));
  const zero = cssVar("--surface-2");
  if (linear) return (v) => (v > 0 ? interpolate(v / (max || 1)) : zero);
  const denom = Math.log1p(max || 1);
  return (v) => (v > 0 ? interpolate(Math.log1p(v) / denom) : zero);
}

export function renderHeatLegend(container, max, noun) {
  const steps = d3.range(0, 1.0001, 0.1).map((t) => Math.round(Math.expm1(t * Math.log1p(max || 1))));
  const color = heatColor(max);
  const gradient = steps.map((v, i) => `${color(Math.max(1, v))} ${(i / (steps.length - 1)) * 100}%`).join(",");
  container.innerHTML = `
    <span class="heat-zero" style="background:${color(0)}"></span><span>0</span>
    <span class="heat-gradient" style="background:linear-gradient(90deg,${gradient})"></span>
    <span>${formatCompact(max)} ${escapeHtml(noun)}</span>`;
}

export function renderHeatmap(container, { clients, dates, range, metric, selected, onSelect }) {
  const [i0, i1] = range;
  const days = dates.slice(i0, i1 + 1);
  const n = days.length;
  const width = Math.max(420, container.clientWidth);
  const innerW = width - LABEL - RIGHT;
  const height = TOP + Math.max(1, clients.length) * ROW;

  const svg = d3
    .select(container)
    .selectAll("svg")
    .data([null])
    .join("svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .attr("height", height);
  svg.selectAll("*").remove();

  if (clients.length === 0) {
    svg.append("text").attr("class", "chart-empty").attr("x", width / 2).attr("y", TOP).attr("text-anchor", "middle").text("No clients match the search.");
    return 0;
  }

  const values = clients.map((c) => c.daily[metric.key].slice(i0, i1 + 1));
  const dayTotals = days.map((d, k) => d3.sum(values, (row) => row[k]));
  const max = d3.max(values.flat()) || 0;
  const color = heatColor(max);
  const cellW = innerW / n;
  const gap = cellW > 6 ? 1 : 0;

  const x = d3.scaleTime().domain([days[0], new Date(+days[n - 1] + DAY)]).range([LABEL, LABEL + innerW]);
  svg
    .append("g")
    .attr("class", "axis axis-top")
    .attr("transform", `translate(0,${TOP - 4})`)
    .call(d3.axisTop(x).ticks(Math.max(2, Math.floor(innerW / 90))).tickFormat(d3.timeFormat("%b %-d")).tickSizeOuter(0))
    .call((axis) => axis.select(".domain").remove());

  const row = svg
    .selectAll("g.heat-row")
    .data(clients)
    .join("g")
    .attr("class", (c) => `heat-row${c.client === selected ? " is-selected" : ""}`)
    .attr("transform", (c, i) => `translate(0,${TOP + i * ROW})`)
    .on("click", (event, c) => onSelect(c.client));

  row.append("rect").attr("class", "heat-row-bg").attr("width", width).attr("height", ROW);

  row
    .append("circle")
    .attr("cx", 6)
    .attr("cy", ROW / 2)
    .attr("r", 4)
    .style("fill", (c) => seriesColor(c.colorKey));

  row
    .append("text")
    .attr("class", "chart-label")
    .attr("x", 16)
    .attr("y", ROW / 2)
    .attr("dy", "0.35em")
    .text((c) => c.client);

  row
    .append("text")
    .attr("class", "chart-label-secondary")
    .attr("x", width - 4)
    .attr("y", ROW / 2)
    .attr("dy", "0.35em")
    .attr("text-anchor", "end")
    .text((c, i) => formatCompact(metric.stackable ? d3.sum(values[i]) : d3.mean(values[i])));

  row.each(function (c, i) {
    d3.select(this)
      .selectAll("rect.cell")
      .data(values[i].map((v, k) => ({ v, k })))
      .join("rect")
      .attr("class", "cell")
      .attr("x", (d) => LABEL + d.k * cellW)
      .attr("y", 1)
      .attr("width", Math.max(0.5, cellW - gap))
      .attr("height", ROW - 2)
      .attr("rx", cellW > 8 ? 2 : 0)
      .style("fill", (d) => color(d.v))
      .on("mouseenter", (event, { v, k }) => {
        showTooltip(
          event,
          rows(escapeHtml(c.client), [
            ["Date", formatDate(days[k])],
            [metric.label, formatCount(v)],
            ["Share of day", formatShare(dayTotals[k] ? v / dayTotals[k] : 0)],
          ])
        );
      })
      .on("mousemove", moveTooltip)
      .on("mouseleave", hideTooltip);
  });

  if (selected) {
    const index = clients.findIndex((c) => c.client === selected);
    if (index >= 0) {
      svg
        .append("rect")
        .attr("class", "heat-selection")
        .attr("x", LABEL - 2)
        .attr("y", TOP + index * ROW)
        .attr("width", innerW + 3)
        .attr("height", ROW);
    }
  }

  return max;
}
