import { METRICS } from "./config.js";
import { bucketLabels, slowCount } from "./data.js";
import { domainTooltip } from "./domain-tooltip.js";
import { escapeHtml, formatCount, formatDuration, formatEdge, formatMetric, formatShare } from "./format.js";
import { hideTooltip, moveTooltip, rows, showTooltip } from "./tooltip.js";
import { heatScale, heatValue } from "./word-cloud.js";

const ROW_HEIGHT = 30;
const ROW_CONTENT = 30;
const BAR_HEIGHT = 10;
const LABEL_GAP = 4;
const MIN_CHART_HEIGHT = 240;

function barPath(width, height, radius) {
  const r = Math.min(radius, width, height / 2);
  if (width <= 0) return "";
  return `M0,0H${width - r}A${r},${r} 0 0 1 ${width},${r}V${height - r}A${r},${r} 0 0 1 ${width - r},${height}H0Z`;
}

function columnPath(x, y, width, height, radius) {
  if (height <= 0 || width <= 0) return "";
  const r = Math.min(radius, width / 2, height);
  return `M${x},${y + height}V${y + r}A${r},${r} 0 0 1 ${x + r},${y}H${x + width - r}A${r},${r} 0 0 1 ${x + width},${y + r}V${y + height}Z`;
}

function truncate(text, maxChars) {
  return text.length > maxChars ? text.slice(0, Math.max(1, maxChars - 1)) + "…" : text;
}

function chartSize(container) {
  return {
    width: Math.max(240, container.clientWidth),
    height: Math.max(MIN_CHART_HEIGHT, container.clientHeight),
  };
}

function prepare(container) {
  const { width, height } = chartSize(container);
  const svg = d3
    .select(container)
    .selectAll("svg")
    .data([null])
    .join("svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .attr("height", height);
  svg.selectAll("*").remove();
  return { svg, width, height };
}

function emptyMessage(svg, width, height, text) {
  svg
    .append("text")
    .attr("class", "chart-label-secondary")
    .attr("x", width / 2)
    .attr("y", height / 2)
    .attr("text-anchor", "middle")
    .text(text);
}

function gridlines(g, y, ticks, innerW) {
  g.append("g")
    .selectAll("line")
    .data(ticks)
    .join("line")
    .attr("class", "gridline")
    .attr("x2", innerW)
    .attr("y1", y)
    .attr("y2", y);
}

function isDecade(value) {
  const l = Math.log10(value);
  return Math.abs(l - Math.round(l)) < 1e-9;
}

function durationTick(seconds) {
  if (seconds === 0) return "0";
  return formatDuration(seconds).replace(" ", "");
}

export function renderTopDomains(container, entries, { metric, selected, onSelect }) {
  const { kind } = METRICS[metric];
  const { svg, width, height } = prepare(container);
  if (entries.length === 0) {
    emptyMessage(svg, width, height, "No domains match the current filters.");
    return;
  }
  const heat = heatScale(container);
  const rowHeight = Math.max(ROW_HEIGHT, height / entries.length);
  const inset = Math.max(0, (rowHeight - ROW_CONTENT) / 2);
  const x = d3
    .scaleLinear()
    .domain([0, d3.max(entries, (d) => d.value) || 1])
    .range([0, width]);

  const row = svg
    .selectAll("g.bar-row")
    .data(entries)
    .join("g")
    .attr("class", "bar-row")
    .classed("is-selected", (d) => d.domain === selected)
    .attr("transform", (d, i) => `translate(0,${i * rowHeight})`);

  row.append("rect").attr("class", "hit").attr("width", width).attr("height", rowHeight);

  row
    .append("text")
    .attr("class", "chart-label")
    .attr("y", inset + 12)
    .text((d) => truncate(`${d.rank}. ${d.domain}`, Math.floor((width - 150) / 7)));

  row
    .append("text")
    .attr("class", "chart-label-secondary")
    .attr("x", width)
    .attr("y", inset + 12)
    .attr("text-anchor", "end")
    .text((d) => `${formatMetric(kind, d.value)} · ${formatCount(d.n)} q`);

  row
    .append("path")
    .attr("class", "heat-bar")
    .attr("fill", (d) => heat(heatValue(d.slowShare)))
    .attr("transform", `translate(0,${inset + 12 + LABEL_GAP + 2})`)
    .attr("d", (d) => barPath(Math.max(2, x(d.value)), BAR_HEIGHT, 4));

  row
    .on("mouseenter", (event, d) => showTooltip(event, domainTooltip(d, metric)))
    .on("mousemove", moveTooltip)
    .on("mouseleave", hideTooltip)
    .on("click", (event, d) => onSelect(d.domain));
}

export function renderDistribution(container, { overall, edges, threshold, selectedEntry, basisLabel }) {
  const margin = { top: 16, right: 8, bottom: 46, left: 44 };
  const { svg, width, height } = prepare(container);
  if (!overall) {
    emptyMessage(svg, width, height, "No reply times recorded.");
    return;
  }

  const innerW = width - margin.left - margin.right;
  const innerH = height - margin.top - margin.bottom;
  const buckets = bucketLabels(edges).map((b) => ({
    ...b,
    count: overall.hist[b.index],
    share: overall.hist[b.index] / overall.n,
    slow: b.lower >= threshold,
    own: selectedEntry ? selectedEntry.stats.hist[b.index] / selectedEntry.stats.n : null,
    ownCount: selectedEntry ? selectedEntry.stats.hist[b.index] : null,
  }));

  const x = d3.scaleBand().domain(buckets.map((b) => b.index)).range([0, innerW]).paddingInner(0.18).paddingOuter(0.05);
  const peak = d3.max(buckets, (b) => Math.max(b.share, b.own ?? 0)) || 1;
  const y = d3.scaleSqrt().domain([0, peak]).range([innerH, 0]).nice();
  const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

  const yTicks = y.ticks(5).filter((t) => t > 0);
  gridlines(g, y, yTicks, innerW);

  g.append("g")
    .attr("class", "axis")
    .call(d3.axisLeft(y).tickValues(yTicks).tickFormat(d3.format(".0%")).tickSize(0).tickPadding(8))
    .call((axis) => axis.select(".domain").remove());

  const edgeTicks = edges.map((edge, i) => ({ edge, x: x(i + 1) - (x.step() * x.paddingInner()) / 2 }));
  g.append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${innerH})`)
    .selectAll("text")
    .data(edgeTicks)
    .join("text")
    .attr("transform", (d) => `translate(${d.x},10) rotate(-40)`)
    .attr("text-anchor", "end")
    .attr("dy", "0.35em")
    .text((d) => formatEdge(d.edge));

  g.append("line").attr("class", "axis-line").attr("x2", innerW).attr("y1", innerH).attr("y2", innerH);

  const bar = g
    .selectAll("g.hist-bar")
    .data(buckets)
    .join("g")
    .attr("class", "hist-bar");

  bar
    .append("path")
    .attr("class", (b) => (b.slow ? "bar bar-slow" : "bar"))
    .attr("opacity", selectedEntry ? 0.45 : 1)
    .attr("d", (b) => columnPath(x(b.index), y(b.share), x.bandwidth(), innerH - y(b.share), 3));

  if (selectedEntry) {
    const line = d3
      .line()
      .x((b) => x(b.index) + x.bandwidth() / 2)
      .y((b) => y(b.own));
    g.append("path").datum(buckets).attr("class", "overlay-line").attr("d", line);
    g.append("g")
      .selectAll("circle")
      .data(buckets.filter((b) => b.ownCount > 0))
      .join("circle")
      .attr("class", "marker marker-selected")
      .attr("r", 4)
      .attr("cx", (b) => x(b.index) + x.bandwidth() / 2)
      .attr("cy", (b) => y(b.own));
  }

  const thresholdIndex = edges.indexOf(threshold);
  if (thresholdIndex >= 0) {
    const tx = edgeTicks[thresholdIndex].x;
    g.append("line").attr("class", "threshold-line").attr("x1", tx).attr("x2", tx).attr("y1", -6).attr("y2", innerH);
    g.append("text")
      .attr("class", "chart-label-secondary threshold-label")
      .attr("x", tx + 4)
      .attr("y", 2)
      .text(`slow > ${formatEdge(threshold)}`);
  }

  bar
    .append("rect")
    .attr("class", "hit")
    .attr("x", (b) => x(b.index) - (x.step() * x.paddingInner()) / 2)
    .attr("width", x.step())
    .attr("height", innerH)
    .on("mouseenter", (event, b) => {
      const range = b.upper == null ? `> ${formatEdge(b.lower)}` : b.index === 0 ? `≤ ${formatEdge(b.upper)}` : `${formatEdge(b.lower)} – ${formatEdge(b.upper)}`;
      const pairs = [
        ["Queries", formatCount(b.count)],
        [`Share of ${basisLabel}`, formatShare(b.share)],
      ];
      if (selectedEntry) {
        pairs.push([escapeHtml(selectedEntry.domain), `${formatCount(b.ownCount)} · ${formatShare(b.own)}`]);
      }
      showTooltip(event, rows(range, pairs));
    })
    .on("mousemove", moveTooltip)
    .on("mouseleave", hideTooltip);
}

export function renderScatter(container, entries, { metric, selected, reference, onSelect }) {
  const { kind } = METRICS[metric];
  const margin = { top: 12, right: 12, bottom: 34, left: 54 };
  const { width, height } = chartSize(container);
  const innerW = width - margin.left - margin.right;
  const innerH = height - margin.top - margin.bottom;

  const root = d3.select(container).classed("scatter", true);
  const canvas = root
    .selectAll("canvas")
    .data([null])
    .join("canvas")
    .style("left", `${margin.left}px`)
    .style("top", `${margin.top}px`)
    .style("width", `${innerW}px`)
    .style("height", `${innerH}px`);
  const svg = root
    .selectAll("svg")
    .data([null])
    .join("svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .attr("height", height);
  svg.selectAll("*").remove();

  const ratio = window.devicePixelRatio || 1;
  const node = canvas.node();
  node.width = Math.round(innerW * ratio);
  node.height = Math.round(innerH * ratio);
  const ctx = node.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, innerW, innerH);

  if (entries.length === 0) {
    emptyMessage(svg, width, height, "No domains match the current filters.");
    return;
  }

  const x = d3
    .scaleLog()
    .domain([d3.min(entries, (d) => d.n), Math.max(2, d3.max(entries, (d) => d.n))])
    .range([0, innerW])
    .nice();

  let y;
  if (kind === "share") {
    y = d3.scaleLinear().domain([0, Math.max(0.01, d3.max(entries, (d) => d.value))]).nice();
  } else if (kind === "count") {
    y = d3.scaleSymlog().domain([0, Math.max(1, d3.max(entries, (d) => d.value))]).nice();
  } else {
    const positive = entries.filter((d) => d.value > 0);
    const low = d3.min(positive, (d) => d.value) ?? 1e-6;
    y = d3.scaleLog().domain([low, Math.max(low * 10, d3.max(entries, (d) => d.value))]).nice().clamp(true);
  }
  y.range([innerH, 0]);

  const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);
  const yTicks = kind === "duration" ? y.ticks(5).filter((t, i, all) => all.length <= 6 || isDecade(t)) : y.ticks(5);
  gridlines(g, y, yTicks, innerW);

  const yFormat = kind === "duration" ? durationTick : kind === "share" ? d3.format(".0%") : d3.format("~s");
  g.append("g")
    .attr("class", "axis")
    .call(d3.axisLeft(y).tickValues(yTicks).tickFormat(yFormat).tickSize(0).tickPadding(8))
    .call((axis) => axis.select(".domain").remove());

  const xTicks = x.ticks().filter(isDecade);
  g.append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${innerH})`)
    .call(d3.axisBottom(x).tickValues(xTicks).tickFormat(d3.format("~s")).tickSizeOuter(0));

  g.append("text")
    .attr("class", "chart-label-secondary")
    .attr("x", innerW)
    .attr("y", innerH + 30)
    .attr("text-anchor", "end")
    .text("Queries per domain (log scale)");

  if (reference != null && kind === "duration" && reference > 0) {
    const ry = y(reference);
    g.append("line").attr("class", "reference-line").attr("x2", innerW).attr("y1", ry).attr("y2", ry);
    g.append("text")
      .attr("class", "chart-label-secondary")
      .attr("x", innerW - 4)
      .attr("y", ry - 4)
      .attr("text-anchor", "end")
      .text(`overall ${formatDuration(reference)}`);
  }

  const heat = heatScale(container);
  const points = entries.map((d) => ({ d, px: x(d.n), py: y(kind === "duration" ? Math.max(d.value, y.domain()[0]) : d.value) }));
  ctx.globalAlpha = 0.65;
  points
    .slice()
    .sort((a, b) => a.d.slowShare - b.d.slowShare)
    .forEach((p) => {
      ctx.fillStyle = heat(heatValue(p.d.slowShare));
      ctx.beginPath();
      ctx.arc(p.px, p.py, 2.6, 0, Math.PI * 2);
      ctx.fill();
    });
  ctx.globalAlpha = 1;

  const selectedPoint = points.find((p) => p.d.domain === selected);
  if (selectedPoint) {
    g.append("circle")
      .attr("class", "marker marker-selected")
      .attr("r", 6)
      .attr("cx", selectedPoint.px)
      .attr("cy", selectedPoint.py);
  }

  const tree = d3.quadtree(points, (p) => p.px, (p) => p.py);
  const hover = g.append("circle").attr("class", "marker marker-hover").attr("r", 5).style("display", "none");

  function nearest(event) {
    const [mx, my] = d3.pointer(event, g.node());
    return tree.find(mx, my, 14);
  }

  g.append("rect")
    .attr("class", "hit")
    .attr("width", innerW)
    .attr("height", innerH)
    .style("cursor", "crosshair")
    .on("mousemove", (event) => {
      const p = nearest(event);
      if (!p) {
        hover.style("display", "none");
        hideTooltip();
        return;
      }
      hover.style("display", null).attr("cx", p.px).attr("cy", p.py);
      showTooltip(event, domainTooltip(p.d, metric));
    })
    .on("mouseleave", () => {
      hover.style("display", "none");
      hideTooltip();
    })
    .on("click", (event) => {
      const p = nearest(event);
      onSelect(p ? p.d.domain : null);
    });
}

export function renderDaily(container, days, { edges, threshold }) {
  const margin = { top: 14, right: 16, bottom: 30, left: 54 };
  const { svg, width, height } = prepare(container);
  const trackH = Math.max(52, Math.round((height - margin.top - margin.bottom) * 0.2));
  const gap = 18;
  const data = days
    .filter((d) => d.upstream)
    .map((d) => ({
      ...d,
      day: d3.timeParse("%Y-%m-%d")(d.date),
      slow: slowCount(d.upstream, edges, threshold),
    }));
  if (data.length === 0) {
    emptyMessage(svg, width, height, "No upstream queries recorded.");
    return;
  }

  const innerW = width - margin.left - margin.right;
  const innerH = height - margin.top - margin.bottom;
  const mainH = innerH - trackH - gap;

  const x = d3
    .scaleTime()
    .domain([d3.min(data, (d) => d.day), d3.timeDay.offset(d3.max(data, (d) => d.day), 1)])
    .range([0, innerW]);
  const dayW = Math.max(1, x(d3.timeDay.offset(data[0].day, 1)) - x(data[0].day));
  const cx = (d) => x(d.day) + dayW / 2;

  const p95Cap = d3.quantile(data.map((d) => d.upstream.p95).sort(d3.ascending), 0.97) * 1.25;
  const y = d3.scaleLinear().domain([0, Math.max(0.001, p95Cap)]).range([mainH, 0]).nice().clamp(true);
  const ySlow = d3.scaleLinear().domain([0, Math.max(1, d3.max(data, (d) => d.slow))]).range([trackH, 0]);

  const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);
  gridlines(g, y, y.ticks(4), innerW);

  g.append("g")
    .attr("class", "axis")
    .call(d3.axisLeft(y).ticks(4).tickFormat(durationTick).tickSize(0).tickPadding(8))
    .call((axis) => axis.select(".domain").remove());

  const band = d3
    .area()
    .x(cx)
    .y0((d) => y(d.upstream.median))
    .y1((d) => y(d.upstream.p95))
    .curve(d3.curveMonotoneX);
  const median = d3
    .line()
    .x(cx)
    .y((d) => y(d.upstream.median))
    .curve(d3.curveMonotoneX);
  const p95 = d3
    .line()
    .x(cx)
    .y((d) => y(d.upstream.p95))
    .curve(d3.curveMonotoneX);

  g.append("path").datum(data).attr("class", "area band").attr("d", band);
  g.append("path").datum(data).attr("class", "line line-faint").attr("d", p95);
  g.append("path").datum(data).attr("class", "line").attr("d", median);

  const track = g.append("g").attr("transform", `translate(0,${mainH + gap})`);
  track
    .selectAll("path")
    .data(data)
    .join("path")
    .attr("class", "bar bar-slow")
    .attr("d", (d) => columnPath(x(d.day) + dayW * 0.15, ySlow(d.slow), dayW * 0.7, trackH - ySlow(d.slow), 2));
  track
    .append("text")
    .attr("class", "chart-label-secondary")
    .attr("x", 0)
    .attr("y", -4)
    .text(`Slow queries per day (> ${formatEdge(threshold)}) · peak ${formatCount(ySlow.domain()[1])}`);

  g.append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${innerH})`)
    .call(d3.axisBottom(x).ticks(Math.max(2, Math.floor(innerW / 90))).tickFormat(d3.timeFormat("%b %-d")).tickSizeOuter(0));

  const crosshair = g.append("line").attr("class", "crosshair").attr("y1", 0).attr("y2", innerH).style("display", "none");
  const dot = g.append("circle").attr("class", "marker marker-hover").attr("r", 4).style("display", "none");
  const bisect = d3.bisector((d) => d.day).center;

  g.append("rect")
    .attr("class", "hit")
    .attr("width", innerW)
    .attr("height", innerH)
    .on("mousemove", (event) => {
      const [mx] = d3.pointer(event, g.node());
      const d = data[Math.max(0, Math.min(data.length - 1, bisect(data, x.invert(mx - dayW / 2))))];
      crosshair.style("display", null).attr("x1", cx(d)).attr("x2", cx(d));
      dot.style("display", null).attr("cx", cx(d)).attr("cy", y(d.upstream.median));
      showTooltip(
        event,
        rows(d3.timeFormat("%a, %b %-d, %Y")(d.day), [
          ["All queries", formatCount(d.queries)],
          ["Upstream", formatCount(d.upstream.n)],
          ["Median", formatDuration(d.upstream.median)],
          ["p95", formatDuration(d.upstream.p95)],
          ["Mean", formatDuration(d.upstream.mean)],
          ["Slowest", formatDuration(d.upstream.max)],
          ["Slow", `${formatCount(d.slow)} · ${formatShare(d.slow / d.upstream.n)}`],
        ])
      );
    })
    .on("mouseleave", () => {
      crosshair.style("display", "none");
      dot.style("display", "none");
      hideTooltip();
    });
}

export function renderHourly(container, hours, { edges, threshold }) {
  const margin = { top: 14, right: 8, bottom: 30, left: 54 };
  const { svg, width, height } = prepare(container);
  const data = hours.map((h) => ({ ...h, slow: slowCount(h.upstream, edges, threshold) }));
  if (!data.some((h) => h.upstream)) {
    emptyMessage(svg, width, height, "No upstream queries recorded.");
    return;
  }

  const innerW = width - margin.left - margin.right;
  const innerH = height - margin.top - margin.bottom;
  const x = d3.scaleBand().domain(d3.range(24)).range([0, innerW]).padding(0.2);
  const y = d3
    .scaleLinear()
    .domain([0, d3.max(data, (h) => h.upstream?.p95 ?? 0) * 1.1 || 0.001])
    .range([innerH, 0])
    .nice();
  const yVolume = d3.scaleLinear().domain([0, d3.max(data, (h) => h.upstream?.n ?? 0) || 1]).range([innerH, innerH * 0.35]);

  const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);
  gridlines(g, y, y.ticks(4), innerW);

  g.append("g")
    .attr("class", "axis")
    .call(d3.axisLeft(y).ticks(4).tickFormat(durationTick).tickSize(0).tickPadding(8))
    .call((axis) => axis.select(".domain").remove());

  g.append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${innerH})`)
    .call(
      d3
        .axisBottom(x)
        .tickValues(d3.range(0, 24, 3))
        .tickFormat((h) => `${String(h).padStart(2, "0")}:00`)
        .tickSizeOuter(0)
    );

  const col = g
    .selectAll("g.hour")
    .data(data)
    .join("g")
    .attr("class", "hour");

  col
    .filter((h) => h.upstream)
    .append("path")
    .attr("class", "volume-bar")
    .attr("d", (h) => columnPath(x(h.hour), yVolume(h.upstream.n), x.bandwidth(), innerH - yVolume(h.upstream.n), 3));

  const active = col.filter((h) => h.upstream);
  const mid = (h) => x(h.hour) + x.bandwidth() / 2;
  active
    .append("line")
    .attr("class", "range-line")
    .attr("x1", mid)
    .attr("x2", mid)
    .attr("y1", (h) => y(h.upstream.median))
    .attr("y2", (h) => y(h.upstream.p95));
  active
    .append("circle")
    .attr("class", "dot-p95")
    .attr("r", 3.5)
    .attr("cx", mid)
    .attr("cy", (h) => y(h.upstream.p95));
  active
    .append("circle")
    .attr("class", "dot-median")
    .attr("r", 4)
    .attr("cx", mid)
    .attr("cy", (h) => y(h.upstream.median));

  col
    .append("rect")
    .attr("class", "hit")
    .attr("x", (h) => x(h.hour) - (x.step() * x.padding()) / 2)
    .attr("width", x.step())
    .attr("height", innerH)
    .on("mouseenter", (event, h) => {
      const label = `${String(h.hour).padStart(2, "0")}:00 – ${String(h.hour).padStart(2, "0")}:59`;
      if (!h.upstream) {
        showTooltip(event, rows(label, [["Upstream", "0"]]));
        return;
      }
      showTooltip(
        event,
        rows(label, [
          ["Upstream", formatCount(h.upstream.n)],
          ["Median", formatDuration(h.upstream.median)],
          ["p95", formatDuration(h.upstream.p95)],
          ["Mean", formatDuration(h.upstream.mean)],
          ["Slowest", formatDuration(h.upstream.max)],
          ["Slow", `${formatCount(h.slow)} · ${formatShare(h.slow / h.upstream.n)}`],
        ])
      );
    })
    .on("mousemove", moveTooltip)
    .on("mouseleave", hideTooltip);
}
