import { seriesColor } from "./data.js";
import { escapeHtml, formatCompact, formatDate, formatShare, formatValue } from "./format.js";
import { hideTooltip, moveTooltip, seriesRows, showTooltip } from "./tooltip.js";

const MARGIN = { top: 12, right: 16, bottom: 28, left: 52 };
const HEIGHT = 400;
const OVERVIEW_HEIGHT = 72;
const DAY = 864e5;
const MAX_TOOLTIP_ROWS = 10;

function prepare(container, height) {
  const width = Math.max(320, container.clientWidth);
  const svg = d3
    .select(container)
    .selectAll("svg")
    .data([null])
    .join("svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .attr("height", height);
  svg.selectAll("*").remove();
  return { svg, width };
}

function timeScale(days, innerW) {
  const domain = days.length > 1 ? [days[0], days[days.length - 1]] : [new Date(+days[0] - DAY / 2), new Date(+days[0] + DAY / 2)];
  return d3.scaleTime().domain(domain).range([0, innerW]);
}

function powersOfTen(max) {
  const ticks = [0];
  for (let p = 1; p <= max * 1.0001; p *= 10) ticks.push(p);
  return ticks;
}

function valueScale(view, scale, max, innerH) {
  if (view === "share") return d3.scaleLinear().domain([0, 1]).range([innerH, 0]);
  if (view === "lines" && scale === "log") {
    return d3.scaleSymlog().constant(1).domain([0, Math.max(1, max)]).range([innerH, 0]);
  }
  return d3.scaleLinear().domain([0, Math.max(1, max)]).nice().range([innerH, 0]);
}

function drawWeekends(g, days, x, innerW, innerH) {
  const half = days.length > 1 ? (x(days[1]) - x(days[0])) / 2 : innerW / 2;
  const weekend = days.filter((d) => d.getDay() === 0 || d.getDay() === 6);
  g.append("g")
    .selectAll("rect")
    .data(weekend)
    .join("rect")
    .attr("class", "weekend")
    .attr("x", (d) => Math.max(0, x(d) - half))
    .attr("width", (d) => Math.min(innerW, x(d) + half) - Math.max(0, x(d) - half))
    .attr("height", innerH);
}

function drawAxes(g, x, y, { innerW, innerH, view, scale, max, days }) {
  const yTicks = view === "lines" && scale === "log" ? powersOfTen(max) : y.ticks(6);
  const yFormat = view === "share" ? d3.format(".0%") : formatCompact;

  g.append("g")
    .selectAll("line")
    .data(yTicks)
    .join("line")
    .attr("class", "gridline")
    .attr("x2", innerW)
    .attr("y1", y)
    .attr("y2", y);

  g.append("g")
    .attr("class", "axis")
    .call(d3.axisLeft(y).tickValues(yTicks).tickFormat(yFormat).tickSize(0).tickPadding(8))
    .call((axis) => axis.select(".domain").remove());

  const xTicks = Math.max(2, Math.min(days.length, Math.floor(innerW / 90)));
  g.append("g")
    .attr("class", "axis axis-x")
    .attr("transform", `translate(0,${innerH})`)
    .call(d3.axisBottom(x).ticks(xTicks).tickFormat(d3.timeFormat("%b %-d")).tickSizeOuter(0));
}

export function renderTimeSeries(container, opts) {
  const { dates, range, series, view, scale, highlight, focus, metric, fractional, onSelect } = opts;
  const { svg, width } = prepare(container, HEIGHT);
  const innerW = width - MARGIN.left - MARGIN.right;
  const innerH = HEIGHT - MARGIN.top - MARGIN.bottom;
  const [i0, i1] = range;
  const days = dates.slice(i0, i1 + 1);
  const g = svg.append("g").attr("transform", `translate(${MARGIN.left},${MARGIN.top})`);

  if (series.length === 0) {
    g.append("text")
      .attr("class", "chart-empty")
      .attr("x", innerW / 2)
      .attr("y", innerH / 2)
      .attr("text-anchor", "middle")
      .text("Every series is hidden. Use the legend to show some again.");
    return;
  }

  const records = days.map((date, k) => {
    const record = { date, index: i0 + k, total: 0 };
    series.forEach((s) => {
      record[s.id] = s.values[i0 + k];
      record.total += s.values[i0 + k];
    });
    return record;
  });

  const stacked = view !== "lines";
  const layers = stacked
    ? d3
        .stack()
        .keys(series.map((s) => s.id))
        .offset(view === "share" ? d3.stackOffsetExpand : d3.stackOffsetNone)(records)
    : null;

  const max = stacked
    ? d3.max(layers[layers.length - 1], (d) => d[1])
    : d3.max([...series, ...(focus ? [focus] : [])], (s) => d3.max(s.values.slice(i0, i1 + 1)));

  const x = timeScale(days, innerW);
  const y = valueScale(view, scale, max ?? 0, innerH);

  drawWeekends(g, days, x, innerW, innerH);
  drawAxes(g, x, y, { innerW, innerH, view, scale, max, days });

  const plot = g.append("g").attr("class", "plot");
  plot.append("rect").attr("class", "hit").attr("width", innerW).attr("height", innerH);

  const dimmed = (id) => highlight != null && id !== highlight;

  if (stacked) {
    const area = d3
      .area()
      .x((d) => x(d.data.date))
      .y0((d) => y(d[0]))
      .y1((d) => y(d[1]));
    plot
      .selectAll("path.layer")
      .data(layers)
      .join("path")
      .attr("class", (d) => `layer${dimmed(d.key) ? " is-dim" : ""}`)
      .attr("d", area)
      .style("fill", (d) => seriesColor(series[d.index].colorKey))
      .on("click", (event, d) => onSelect?.(series[d.index]));
  } else {
    const line = (s) =>
      d3
        .line()
        .x((d, k) => x(days[k]))
        .y((d) => y(d))
        .curve(d3.curveMonotoneX)(s.values.slice(i0, i1 + 1));

    const ordered = [...series].sort((a, b) => (a.id === highlight) - (b.id === highlight));
    const lineGroups = plot.selectAll("g.series").data(ordered).join("g").attr("class", "series");
    lineGroups
      .append("path")
      .attr("class", (s) => `series-line${dimmed(s.id) ? " is-dim" : ""}${s.id === highlight ? " is-active" : ""}`)
      .attr("d", line)
      .style("stroke", (s) => seriesColor(s.colorKey));
    lineGroups
      .append("path")
      .attr("class", "line-hit")
      .attr("d", line)
      .on("click", (event, s) => onSelect?.(s));

    if (focus) {
      plot.append("path").attr("class", "focus-line").attr("d", line(focus));
    }
  }

  const crosshair = plot.append("line").attr("class", "crosshair").attr("y1", 0).attr("y2", innerH).style("display", "none");
  const markers = plot.append("g").style("display", "none");

  function indexAt(event) {
    const [mx] = d3.pointer(event, plot.node());
    if (days.length === 1) return 0;
    const step = innerW / (days.length - 1);
    return Math.max(0, Math.min(days.length - 1, Math.round(mx / step)));
  }

  function tooltipFor(k) {
    const r = records[k];
    const items = series.map((s) => {
      const value = r[s.id];
      const text =
        view === "share"
          ? `${formatShare(r.total ? value / r.total : 0)} · ${formatValue(value, fractional)}`
          : formatValue(value, fractional);
      return { color: seriesColor(s.colorKey), label: escapeHtml(s.label), value: text, raw: value, active: s.id === highlight };
    });
    if (focus) {
      items.push({ color: "var(--text-primary)", label: escapeHtml(focus.label), value: formatValue(focus.values[r.index], fractional), raw: -1, active: true });
    }
    items.sort((a, b) => b.raw - a.raw);
    const shown = items.slice(0, MAX_TOOLTIP_ROWS);
    const footer = metric.stackable ? [["Total", formatValue(r.total, fractional)]] : [];
    if (items.length > shown.length) footer.unshift([`${items.length - shown.length} more`, ""]);
    return seriesRows(formatDate(r.date), shown, footer);
  }

  plot
    .on("pointermove", (event) => {
      const k = indexAt(event);
      const r = records[k];
      const cx = x(r.date);
      crosshair.style("display", null).attr("x1", cx).attr("x2", cx);
      const points = stacked
        ? layers.map((layer, i) => ({ y: y(layer[k][1]), colorKey: series[i].colorKey, id: series[i].id }))
        : series.map((s) => ({ y: y(r[s.id]), colorKey: s.colorKey, id: s.id }));
      if (focus && !stacked) points.push({ y: y(focus.values[r.index]), colorKey: null, id: "__focus" });
      markers
        .style("display", null)
        .selectAll("circle")
        .data(points)
        .join("circle")
        .attr("class", "marker")
        .attr("r", 4)
        .attr("cx", cx)
        .attr("cy", (p) => p.y)
        .style("fill", (p) => (p.colorKey ? seriesColor(p.colorKey) : "var(--text-primary)"))
        .style("opacity", (p) => (dimmed(p.id) && p.id !== "__focus" ? 0.25 : 1));
      showTooltip(event, tooltipFor(k));
      moveTooltip(event);
    })
    .on("pointerleave", () => {
      crosshair.style("display", "none");
      markers.style("display", "none");
      hideTooltip();
    });
}

export function renderOverview(container, { dates, values, range, onBrush }) {
  const margin = { top: 4, right: MARGIN.right, bottom: 20, left: MARGIN.left };
  const { svg, width } = prepare(container, OVERVIEW_HEIGHT);
  const innerW = width - margin.left - margin.right;
  const innerH = OVERVIEW_HEIGHT - margin.top - margin.bottom;
  const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);
  const n = dates.length;

  const x = timeScale(dates, innerW);
  const y = d3.scaleLinear().domain([0, d3.max(values) || 1]).range([innerH, 0]);

  g.append("path")
    .datum(values)
    .attr("class", "overview-area")
    .attr(
      "d",
      d3
        .area()
        .x((d, i) => x(dates[i]))
        .y0(innerH)
        .y1((d) => y(d))
        .curve(d3.curveMonotoneX)
    );

  g.append("g")
    .attr("class", "axis axis-x")
    .attr("transform", `translate(0,${innerH})`)
    .call(d3.axisBottom(x).ticks(Math.max(2, Math.floor(innerW / 90))).tickFormat(d3.timeFormat("%b %-d")).tickSizeOuter(0));

  if (n < 2) return;
  const step = innerW / (n - 1);
  const toIndex = (px) => Math.max(0, Math.min(n - 1, Math.round(px / step)));

  const brush = d3
    .brushX()
    .extent([
      [0, 0],
      [innerW, innerH],
    ])
    .on("end", (event) => {
      if (!event.sourceEvent) return;
      if (!event.selection) {
        onBrush([0, n - 1]);
        return;
      }
      let [a, b] = event.selection.map(toIndex);
      if (a === b) b = Math.min(n - 1, a + 1);
      onBrush([a, b]);
    });

  const brushG = g.append("g").attr("class", "brush").call(brush);
  const [i0, i1] = range;
  if (i0 !== 0 || i1 !== n - 1) brushG.call(brush.move, [i0 * step, i1 * step]);
}
