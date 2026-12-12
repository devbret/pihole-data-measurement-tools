import { escapeHtml, formatCount, formatShare } from "./format.js";
import { domainTooltip } from "./domain-tooltip.js";
import { hideTooltip, moveTooltip, rows, showTooltip } from "./tooltip.js";

const ROW_HEIGHT = 32;
const BAR_HEIGHT = 10;
const LABEL_GAP = 4;

function barPath(width, height, radius) {
  const r = Math.min(radius, width, height / 2);
  if (width <= 0) return "";
  return `M0,0H${width - r}A${r},${r} 0 0 1 ${width},${r}V${height - r}A${r},${r} 0 0 1 ${width - r},${height}H0Z`;
}

function truncate(text, maxChars) {
  return text.length > maxChars ? text.slice(0, Math.max(1, maxChars - 1)) + "…" : text;
}

function prepare(container, height) {
  const width = Math.max(240, container.clientWidth);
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

export function renderBars(container, items, { label, tooltip, onClick, isSelected }) {
  const height = Math.max(ROW_HEIGHT, items.length * ROW_HEIGHT);
  const { svg, width } = prepare(container, height);
  const x = d3
    .scaleLinear()
    .domain([0, d3.max(items, (d) => d.count) || 1])
    .range([0, width]);

  const row = svg
    .selectAll("g.bar-row")
    .data(items)
    .join("g")
    .attr("class", "bar-row")
    .classed("is-selected", (d) => isSelected?.(d) ?? false)
    .attr("transform", (d, i) => `translate(0,${i * ROW_HEIGHT})`);

  row
    .append("rect")
    .attr("class", "hit")
    .attr("width", width)
    .attr("height", ROW_HEIGHT);

  row
    .append("text")
    .attr("class", "chart-label")
    .attr("y", 12)
    .text((d) => truncate(label(d), Math.floor((width - 130) / 7)));

  row
    .append("text")
    .attr("class", "chart-label-secondary")
    .attr("x", width)
    .attr("y", 12)
    .attr("text-anchor", "end")
    .text((d) => `${formatCount(d.count)} · ${formatShare(d.share)}`);

  row
    .append("path")
    .attr("class", "bar")
    .attr("transform", `translate(0,${12 + LABEL_GAP + 2})`)
    .attr("d", (d) => barPath(Math.max(2, x(d.count)), BAR_HEIGHT, 4));

  row
    .on("mouseenter", (event, d) => showTooltip(event, tooltip(d)))
    .on("mousemove", moveTooltip)
    .on("mouseleave", hideTooltip)
    .on("click", (event, d) => onClick?.(d));
}

export function renderTopDomains(container, entries, { selected, onSelect }) {
  renderBars(container, entries, {
    label: (d) => `${d.rank}. ${d.domain}`,
    tooltip: domainTooltip,
    onClick: (d) => onSelect(d.domain),
    isSelected: (d) => d.domain === selected,
  });
}

export function renderSuffixes(container, groups, { activeSuffix, onSelect }) {
  renderBars(container, groups, {
    label: (d) => d.suffix,
    tooltip: (d) =>
      rows(escapeHtml(d.suffix), [
        ["Blocked", formatCount(d.count)],
        ["Share of blocks", formatShare(d.share)],
        ["Domains", formatCount(d.domains)],
        ...(d.members ? [["Includes", escapeHtml(d.members.slice(0, 6).join(" ") + (d.members.length > 6 ? " …" : ""))]] : []),
      ]),
    onClick: (d) => onSelect(d.key === "other" ? "other" : d.suffix),
    isSelected: (d) => (d.key === "other" ? activeSuffix === "other" : d.suffix === activeSuffix),
  });
}

export function renderCumulative(container, entries, { selected, onSelect }) {
  const height = 300;
  const margin = { top: 12, right: 16, bottom: 30, left: 44 };
  const { svg, width } = prepare(container, height);
  if (entries.length === 0) return;

  const innerW = width - margin.left - margin.right;
  const innerH = height - margin.top - margin.bottom;
  const n = entries.length;

  const x = d3.scaleLog().domain([1, Math.max(2, n)]).range([0, innerW]);
  const y = d3.scaleLinear().domain([0, 1]).range([innerH, 0]);
  const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

  g.append("g")
    .selectAll("line")
    .data(y.ticks(5))
    .join("line")
    .attr("class", "gridline")
    .attr("x2", innerW)
    .attr("y1", y)
    .attr("y2", y);

  const xTicks = [1, 10, 100, 1000, 10000].filter((t) => t < n * 0.8).concat(n);
  g.append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${innerH})`)
    .call(d3.axisBottom(x).tickValues(xTicks).tickFormat(d3.format(",")).tickSizeOuter(0));

  g.append("g")
    .attr("class", "axis")
    .call(d3.axisLeft(y).ticks(5).tickFormat(d3.format(".0%")).tickSize(0).tickPadding(8))
    .call((axis) => axis.select(".domain").remove());

  g.append("text")
    .attr("class", "chart-label-secondary")
    .attr("x", innerW)
    .attr("y", innerH + 26)
    .attr("text-anchor", "end")
    .text("Domains included (by rank, log scale)");

  const area = d3
    .area()
    .x((d) => x(d.rank))
    .y0(innerH)
    .y1((d) => y(d.cumulative));
  const line = d3
    .line()
    .x((d) => x(d.rank))
    .y((d) => y(d.cumulative));

  g.append("path").datum(entries).attr("class", "area").attr("d", area);
  g.append("path").datum(entries).attr("class", "line").attr("d", line);

  const thresholds = [0.5, 0.8, 0.95]
    .map((t) => ({ t, d: entries.find((e) => e.cumulative >= t) }))
    .filter((r) => r.d);

  const ref = g.append("g").selectAll("g").data(thresholds).join("g");
  ref
    .append("line")
    .attr("class", "reference-line")
    .attr("x1", (r) => x(r.d.rank))
    .attr("x2", (r) => x(r.d.rank))
    .attr("y1", (r) => y(r.d.cumulative))
    .attr("y2", innerH);
  ref
    .append("text")
    .attr("class", "chart-label-secondary")
    .attr("x", (r) => x(r.d.rank) + 4)
    .attr("y", (r, i) => innerH - 6 - i * 14)
    .text((r) => `${d3.format(".0%")(r.t)} in ${formatCount(r.d.rank)}`);

  const selectedEntry = entries.find((d) => d.domain === selected);
  if (selectedEntry) {
    g.append("circle")
      .attr("class", "marker marker-selected")
      .attr("r", 5)
      .attr("cx", x(selectedEntry.rank))
      .attr("cy", y(selectedEntry.cumulative));
  }

  const crosshair = g.append("line").attr("class", "crosshair").attr("y1", 0).attr("y2", innerH).style("display", "none");
  const dot = g.append("circle").attr("class", "marker marker-hover").attr("r", 5).style("display", "none");

  const ranks = entries.map((d) => d.rank);
  function nearest(event) {
    const [mx] = d3.pointer(event, g.node());
    const rank = x.invert(Math.max(0, Math.min(innerW, mx)));
    const i = Math.min(n - 1, Math.max(0, d3.bisectCenter(ranks, rank)));
    return entries[i];
  }

  g.append("rect")
    .attr("class", "hit")
    .attr("width", innerW)
    .attr("height", innerH)
    .style("cursor", "crosshair")
    .on("mousemove", (event) => {
      const d = nearest(event);
      crosshair.style("display", null).attr("x1", x(d.rank)).attr("x2", x(d.rank));
      dot.style("display", null).attr("cx", x(d.rank)).attr("cy", y(d.cumulative));
      showTooltip(
        event,
        rows(`Top ${formatCount(d.rank)} domain${d.rank === 1 ? "" : "s"}`, [
          ["Cumulative share", formatShare(d.cumulative)],
          [`#${formatCount(d.rank)}`, escapeHtml(d.domain)],
          ["Its blocks", formatCount(d.count)],
        ])
      );
    })
    .on("mouseleave", () => {
      crosshair.style("display", "none");
      dot.style("display", "none");
      hideTooltip();
    })
    .on("click", (event) => onSelect(nearest(event).domain));
}
