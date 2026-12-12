import { GROUPS } from "./config.js";
import { formatAverage, formatCount, formatHourRange, formatShare } from "./format.js";
import { hideTooltip, moveTooltip, rows, showTooltip } from "./tooltip.js";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export function heatMetrics(data, selected) {
  const status = data.byCode.get(selected);
  return {
    volume: {
      label: "Queries per day",
      color: cssVar("--series-1"),
      value: (c) => c.total / c.divisor,
      format: formatAverage,
    },
    block: {
      label: "Block rate",
      color: GROUPS.blocked.color,
      value: (c) => (c.total ? c.blockRate : null),
      format: formatShare,
    },
    cache: {
      label: "Cache hit rate",
      color: GROUPS.allowed.color,
      value: (c) => c.cacheRate,
      format: formatShare,
    },
    status: {
      label: status ? `${status.label} share` : "Selected status share",
      color: status ? status.color : cssVar("--series-1"),
      value: (c) => (c.total && status ? (c.counts[status.code] || 0) / c.total : null),
      format: formatShare,
    },
  };
}

export function renderHeatmap(el, legendEl, data, state) {
  const metric = heatMetrics(data, state.selected)[state.heatMetric];
  el.innerHTML = "";

  const width = Math.max(360, el.clientWidth);
  const margin = { top: 22, right: 8, bottom: 8, left: 40 };
  const cell = (width - margin.left - margin.right) / 24;
  const rowHeight = Math.min(34, Math.max(20, cell * 0.9));
  const height = margin.top + margin.bottom + rowHeight * 7;

  const values = data.grid.map((c) => metric.value(c)).filter((v) => v != null);
  const [lo, hi] = d3.extent(values);
  const start = metric.format === formatShare ? Math.min(lo ?? 0, 0) : 0;
  const color = d3.scaleSequential(d3.interpolateRgb.gamma(1.6)(cssVar("--surface-2"), metric.color)).domain([start, hi || 1]);

  const svg = d3.select(el).append("svg").attr("viewBox", [0, 0, width, height]).attr("width", width).attr("height", height);

  svg
    .append("g")
    .selectAll("text")
    .data(d3.range(0, 24, cell < 26 ? 2 : 1))
    .join("text")
    .attr("class", "heat-label")
    .attr("x", (h) => margin.left + h * cell + cell / 2)
    .attr("y", margin.top - 8)
    .attr("text-anchor", "middle")
    .text((h) => String(h).padStart(2, "0"));

  svg
    .append("g")
    .selectAll("text")
    .data(DAYS)
    .join("text")
    .attr("class", "heat-label")
    .attr("x", margin.left - 8)
    .attr("y", (_, i) => margin.top + i * rowHeight + rowHeight / 2)
    .attr("dy", "0.35em")
    .attr("text-anchor", "end")
    .text((d) => d);

  svg
    .append("g")
    .selectAll("rect")
    .data(data.grid)
    .join("rect")
    .attr("class", "heat-cell")
    .attr("x", (c) => margin.left + c.hour * cell + 1)
    .attr("y", (c) => margin.top + c.weekday * rowHeight + 1)
    .attr("width", cell - 2)
    .attr("height", rowHeight - 2)
    .attr("rx", 3)
    .attr("fill", (c) => {
      const v = metric.value(c);
      return v == null ? "transparent" : color(v);
    })
    .on("mouseenter mousemove", (e, c) => {
      showTooltip(
        e,
        rows(`${DAYS[c.weekday]} ${formatHourRange(c.hour)}`, [
          [metric.label, metric.format(metric.value(c))],
          ["Queries per day", formatAverage(c.total / c.divisor)],
          ["Total queries", formatCount(c.total)],
          ["Blocked", formatShare(c.blockRate)],
          ["Cache hit rate", formatShare(c.cacheRate)],
        ]),
      );
      moveTooltip(e);
    })
    .on("mouseleave", hideTooltip);

  legendEl.innerHTML = `<span>${metric.label}</span>
    <span class="heat-scale">
      <i>${metric.format(start)}</i>
      <span class="heat-ramp" style="background:linear-gradient(90deg, ${color(start)}, ${color((start + (hi || 1)) / 2)}, ${color(hi || 1)})"></span>
      <i>${metric.format(hi || 0)}</i>
    </span>`;
}
