import { formatAverage, formatCompact, formatCount, formatShare } from "./format.js";
import { seriesCount } from "./data.js";
import { hideTooltip, moveTooltip, showTooltip, swatch } from "./tooltip.js";

const HEIGHT = 400;

function bucketRows(buckets, series, mode) {
  return buckets.map((bucket) => {
    const counts = Object.fromEntries(series.map((s) => [s.key, seriesCount(bucket, s)]));
    const visible = d3.sum(Object.values(counts));
    const values = {};
    for (const s of series) {
      values[s.key] =
        mode === "share" ? (visible ? counts[s.key] / visible : 0) : counts[s.key] / (mode === "average" ? bucket.divisor : 1);
    }
    return { bucket, counts, visible, values };
  });
}

function tickKeys(buckets, axis, innerWidth) {
  if (axis !== "day") {
    const step = innerWidth < 520 && axis === "hour" ? 3 : innerWidth < 760 && axis === "hour" ? 2 : 1;
    return buckets.filter((_, i) => i % step === 0).map((b) => b.key);
  }
  const step = Math.max(1, Math.ceil(buckets.length / Math.max(2, innerWidth / 64)));
  return buckets.filter((_, i) => i % step === 0).map((b) => b.key);
}

function tooltipHtml(row, series, mode, focusKey) {
  const { bucket, counts, visible } = row;
  const unit = mode === "average" ? " / day" : "";
  const items = series
    .map((s) => {
      const n = counts[s.key];
      const value = mode === "average" ? formatAverage(n / bucket.divisor) : formatCount(n);
      return `<li class="${s.key === focusKey ? "is-focus" : ""}${n ? "" : " is-zero"}">${swatch(s.color)}<span>${s.label}</span><b>${value}</b><em>${formatShare(visible ? n / visible : 0)}</em></li>`;
    })
    .reverse()
    .join("");
  const totalValue = mode === "average" ? formatAverage(visible / bucket.divisor) + unit : formatCount(visible);
  const divisorNote =
    mode === "average" && bucket.divisor > 1 ? `<span class="tip-note">averaged over ${bucket.divisor} days</span>` : "";
  return `<strong>${bucket.label}</strong>${divisorNote}
    <ul class="tip-list">${items}</ul>
    <dl>
      <dt>Shown</dt><dd>${totalValue}</dd>
      <dt>Block rate</dt><dd>${formatShare(bucket.blockRate)}</dd>
      <dt>Cache hit rate</dt><dd>${formatShare(bucket.cacheRate)}</dd>
    </dl>`;
}

export function setChartFocus(el, key) {
  d3.select(el)
    .selectAll(".layer")
    .classed("is-dim", function () {
      return Boolean(key) && this.dataset.key !== key;
    });
}

export function drawStackedChart(el, { buckets, series, mode, axis, onSelect }) {
  el.innerHTML = "";
  if (!series.length) {
    el.innerHTML = `<p class="empty">Every status is hidden. Turn one back on in the legend.</p>`;
    return;
  }

  const width = Math.max(320, el.clientWidth);
  const showRate = mode !== "share";
  const margin = { top: 12, right: showRate ? 52 : 16, bottom: 34, left: 56 };
  const innerWidth = width - margin.left - margin.right;

  const rows = bucketRows(buckets, series, mode);
  const keys = series.map((s) => s.key);
  const stacked = d3.stack().keys(keys).value((row, key) => row.values[key])(rows);

  const x = d3
    .scaleBand()
    .domain(buckets.map((b) => b.key))
    .range([margin.left, width - margin.right])
    .paddingInner(axis === "day" ? 0.12 : 0.18)
    .paddingOuter(0.05);
  const yMax = mode === "share" ? 1 : d3.max(rows, (r) => d3.sum(Object.values(r.values))) || 1;
  const y = d3.scaleLinear().domain([0, yMax]).nice().range([HEIGHT - margin.bottom, margin.top]);

  const svg = d3
    .select(el)
    .append("svg")
    .attr("viewBox", [0, 0, width, HEIGHT])
    .attr("width", width)
    .attr("height", HEIGHT)
    .attr("role", "img")
    .attr("aria-label", "Stacked bar chart of query statuses");

  if (axis === "day") {
    svg
      .append("g")
      .attr("class", "weekend")
      .selectAll("rect")
      .data(buckets.filter((b) => b.date && (b.date.getDay() === 0 || b.date.getDay() === 6)))
      .join("rect")
      .attr("x", (b) => x(b.key) - (x.step() * x.paddingInner()) / 2)
      .attr("width", x.step())
      .attr("y", margin.top)
      .attr("height", HEIGHT - margin.top - margin.bottom);
  }

  const yFormat = mode === "share" ? d3.format(".0%") : formatCompact;
  svg
    .append("g")
    .attr("class", "grid")
    .attr("transform", `translate(${margin.left},0)`)
    .call(d3.axisLeft(y).ticks(6).tickSize(-innerWidth).tickFormat(""))
    .call((g) => g.select(".domain").remove());

  svg
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(${margin.left},0)`)
    .call(d3.axisLeft(y).ticks(6).tickFormat(yFormat).tickSizeOuter(0))
    .call((g) => g.select(".domain").remove());

  const ticks = tickKeys(buckets, axis, innerWidth);
  const byKey = new Map(buckets.map((b) => [b.key, b]));
  const tickLabel = (key) => {
    const b = byKey.get(key);
    if (axis === "day") return d3.timeFormat("%b %-d")(b.date);
    if (axis === "weekday") return innerWidth < 560 ? b.short : b.label;
    return b.short;
  };
  svg
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${HEIGHT - margin.bottom})`)
    .call(d3.axisBottom(x).tickValues(ticks).tickFormat(tickLabel).tickSizeOuter(0));

  const highlight = svg.append("rect").attr("class", "column-highlight").attr("y", margin.top).attr("height", HEIGHT - margin.top - margin.bottom).attr("width", x.step()).style("opacity", 0);

  const layers = svg
    .append("g")
    .selectAll("g")
    .data(stacked)
    .join("g")
    .attr("fill", (d) => series.find((s) => s.key === d.key).color)
    .attr("data-key", (d) => d.key)
    .attr("class", "layer");

  layers
    .selectAll("rect")
    .data((d) => d.map((p) => Object.assign(p, { key: d.key })))
    .join("rect")
    .attr("class", "segment")
    .attr("x", (p) => x(p.data.bucket.key))
    .attr("width", x.bandwidth())
    .attr("y", (p) => y(p[1]))
    .attr("height", (p) => Math.max(0, y(p[0]) - y(p[1])));

  if (showRate) {
    const rateMax = d3.max(rows, (r) => r.bucket.blockRate) || 0.01;
    const y2 = d3.scaleLinear().domain([0, rateMax * 1.15]).nice().range([HEIGHT - margin.bottom, margin.top]);
    svg
      .append("g")
      .attr("class", "axis axis-rate")
      .attr("transform", `translate(${width - margin.right},0)`)
      .call(d3.axisRight(y2).ticks(5).tickFormat(d3.format(".0%")).tickSizeOuter(0))
      .call((g) => g.select(".domain").remove());
    const cx = (r) => x(r.bucket.key) + x.bandwidth() / 2;
    svg
      .append("path")
      .datum(rows)
      .attr("class", "rate-line")
      .attr("d", d3.line().x(cx).y((r) => y2(r.bucket.blockRate)).curve(d3.curveMonotoneX));
    if (rows.length <= 40) {
      svg
        .append("g")
        .selectAll("circle")
        .data(rows)
        .join("circle")
        .attr("class", "rate-dot")
        .attr("cx", cx)
        .attr("cy", (r) => y2(r.bucket.blockRate))
        .attr("r", 3);
    }
  }

  const hitboxes = svg
    .append("g")
    .selectAll("rect")
    .data(rows)
    .join("rect")
    .attr("class", "hitbox")
    .attr("x", (r) => x(r.bucket.key) - (x.step() * x.paddingInner()) / 2)
    .attr("width", x.step())
    .attr("y", margin.top)
    .attr("height", HEIGHT - margin.top - margin.bottom);

  const segmentAt = (row, event) => {
    const [, py] = d3.pointer(event, svg.node());
    const value = y.invert(py);
    let acc = 0;
    for (const s of series) {
      acc += row.values[s.key];
      if (value <= acc && row.values[s.key] > 0) return s.key;
    }
    return null;
  };

  hitboxes
    .on("mouseenter mousemove", (event, row) => {
      const hovered = segmentAt(row, event);
      highlight.attr("x", x(row.bucket.key) - (x.step() * x.paddingInner()) / 2).style("opacity", 1);
      showTooltip(event, tooltipHtml(row, series, mode, hovered));
      moveTooltip(event);
      el.style.cursor = hovered ? "pointer" : "default";
    })
    .on("mouseleave", () => {
      highlight.style("opacity", 0);
      hideTooltip();
    })
    .on("click", (event, row) => {
      const hovered = segmentAt(row, event);
      if (hovered) onSelect(hovered);
    });
}
