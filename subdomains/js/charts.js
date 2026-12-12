import { OUTCOMES } from "./config.js";
import { denseDaily } from "./data.js";
import { escapeHtml, formatCompact, formatCount, formatMetric, formatShare } from "./format.js";
import { hideTooltip, moveTooltip, rows, showTooltip } from "./tooltip.js";

const MARGIN = { top: 12, right: 12, bottom: 28, left: 48 };

function frame(element, height) {
  const width = Math.max(element.clientWidth, 280);
  element.innerHTML = "";
  const svg = d3.select(element).append("svg").attr("width", width).attr("height", height).attr("viewBox", `0 0 ${width} ${height}`);
  const inner = { width: width - MARGIN.left - MARGIN.right, height: height - MARGIN.top - MARGIN.bottom };
  const g = svg.append("g").attr("transform", `translate(${MARGIN.left},${MARGIN.top})`);
  return { svg, g, inner };
}

function yAxis(g, y, width) {
  g.append("g")
    .attr("class", "axis axis-y")
    .call(d3.axisLeft(y).ticks(4).tickSize(-width).tickFormat((v) => (v >= 1000 ? formatCompact(v) : formatCount(v))))
    .call((a) => a.select(".domain").remove());
}

function roundedTop(x, y, w, h, r) {
  if (h <= 0) return "";
  const rr = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}

export function renderDaily(element, model, node) {
  const { days } = model;
  const data = denseDaily(node, days.length);
  const { g, inner } = frame(element, 260);
  const x = d3.scaleBand().domain(d3.range(days.length)).range([0, inner.width]).paddingInner(days.length > 60 ? 0.15 : 0.25);
  const y = d3.scaleLinear().domain([0, d3.max(data, (d) => d.total) || 1]).nice().range([inner.height, 0]);
  const keys = OUTCOMES.map((o) => o.key);
  const series = d3.stack().keys(keys)(data);

  yAxis(g, y, inner.width);

  const step = Math.ceil(days.length / Math.max(2, Math.floor(inner.width / 90)));
  g.append("g")
    .attr("class", "axis axis-x")
    .attr("transform", `translate(0,${inner.height})`)
    .call(
      d3
        .axisBottom(x)
        .tickValues(d3.range(0, days.length, step))
        .tickSize(0)
        .tickPadding(8)
        .tickFormat((i) => d3.timeFormat("%b %-d")(days[i]))
    )
    .call((a) => a.select(".domain").remove());

  const columns = g.append("g");
  series.forEach((layer, k) => {
    const isTop = (d, i) => keys.slice(k + 1).every((key) => data[i][key] === 0);
    columns
      .append("g")
      .attr("fill", OUTCOMES[k].color)
      .selectAll("path")
      .data(layer)
      .join("path")
      .attr("class", "seg")
      .attr("d", (d, i) => {
        const top = y(d[1]);
        const h = y(d[0]) - top;
        if (h <= 0) return "";
        const radius = isTop(d, i) ? Math.min(3, x.bandwidth() / 2) : 0;
        return roundedTop(x(i), top, x.bandwidth(), h, radius);
      });
  });

  const hover = g.append("rect").attr("class", "hover-band").attr("width", x.step()).attr("height", inner.height).style("opacity", 0);

  g.append("rect")
    .attr("class", "hit-area")
    .attr("width", inner.width)
    .attr("height", inner.height)
    .on("mousemove", (event) => {
      const [mx] = d3.pointer(event);
      const i = Math.max(0, Math.min(days.length - 1, Math.floor(mx / x.step())));
      const d = data[i];
      hover.attr("x", x(i) - (x.step() - x.bandwidth()) / 2).style("opacity", 1);
      const pairs = [["Total", formatCount(d.total)]].concat(
        OUTCOMES.map((o) => [`<i class="key" style="background:${o.color}"></i>${o.label}`, `${formatCount(d[o.key])} <small>${d.total ? formatShare(d[o.key] / d.total) : ""}</small>`])
      );
      showTooltip(event, rows(d3.timeFormat("%a, %b %-d, %Y")(days[i]), pairs));
      moveTooltip(event);
    })
    .on("mouseleave", () => {
      hover.style("opacity", 0);
      hideTooltip();
    });

  const peak = d3.greatest(data, (d) => d.total);
  const active = data.filter((d) => d.total > 0);
  return peak && peak.total
    ? `${escapeHtml(node.id)} · peak ${formatCount(peak.total)} on ${d3.timeFormat("%b %-d")(days[peak.i])} · average ${formatCount(Math.round(d3.mean(active, (d) => d.total)))} per active day`
    : `${escapeHtml(node.id)} · no dated queries`;
}

export function renderHourly(element, node) {
  const counts = node.stats.hourly;
  const total = d3.sum(counts) || 1;
  const { g, inner } = frame(element, Math.max(element.clientHeight, 220));
  const x = d3.scaleBand().domain(d3.range(24)).range([0, inner.width]).paddingInner(0.2);
  const y = d3.scaleLinear().domain([0, d3.max(counts) || 1]).nice().range([inner.height, 0]);

  yAxis(g, y, inner.width);
  g.append("g")
    .attr("class", "axis axis-x")
    .attr("transform", `translate(0,${inner.height})`)
    .call(d3.axisBottom(x).tickValues([0, 3, 6, 9, 12, 15, 18, 21]).tickSize(0).tickPadding(8).tickFormat((h) => `${String(h).padStart(2, "0")}:00`))
    .call((a) => a.select(".domain").remove());

  const peak = d3.maxIndex(counts);
  g.append("g")
    .selectAll("path")
    .data(counts)
    .join("path")
    .attr("class", (d, h) => `hour-bar${h === peak ? " is-peak" : ""}`)
    .attr("d", (d, h) => roundedTop(x(h), y(d), x.bandwidth(), inner.height - y(d), 3));

  const hover = g.append("rect").attr("class", "hover-band").attr("width", x.step()).attr("height", inner.height).style("opacity", 0);
  g.append("rect")
    .attr("class", "hit-area")
    .attr("width", inner.width)
    .attr("height", inner.height)
    .on("mousemove", (event) => {
      const [mx] = d3.pointer(event);
      const h = Math.max(0, Math.min(23, Math.floor(mx / x.step())));
      hover.attr("x", x(h) - (x.step() - x.bandwidth()) / 2).style("opacity", 1);
      const label = `${String(h).padStart(2, "0")}:00 – ${String((h + 1) % 24).padStart(2, "0")}:00`;
      showTooltip(event, rows(label, [["Queries", formatCount(counts[h])], ["Share of day", formatShare(counts[h] / total)]]));
    })
    .on("mouseleave", () => {
      hover.style("opacity", 0);
      hideTooltip();
    });

  const quiet = d3.minIndex(counts);
  return `Busiest at ${String(peak).padStart(2, "0")}:00 (${formatShare(counts[peak] / total)}), quietest at ${String(quiet).padStart(2, "0")}:00`;
}

export function renderIcicle(element, model, color, selectedId, onSelect) {
  const width = Math.max(element.clientWidth, 280);
  const height = 420;
  element.innerHTML = "";
  const hierarchy = d3
    .hierarchy(model.report.tree)
    .sum((d) => d.own)
    .sort((a, b) => b.value - a.value);
  const levels = hierarchy.height + 1;
  d3.partition().size([height, width]).padding(0)(hierarchy);

  const svg = d3.select(element).append("svg").attr("width", width).attr("height", height).attr("viewBox", `0 0 ${width} ${height}`);
  const cells = hierarchy.descendants().filter((d) => d.x1 - d.x0 >= 0.6);
  const selected = model.byId.get(selectedId);
  const path = new Set(selected ? selected.ancestors().map((d) => d.id) : []);

  const cell = svg
    .selectAll("g")
    .data(cells)
    .join("g")
    .attr("class", "cell")
    .attr("transform", (d) => `translate(${d.y0},${d.x0})`)
    .classed("is-selected", (d) => d.data.fqdn === selectedId)
    .classed("is-path", (d) => path.has(d.data.fqdn) && d.data.fqdn !== selectedId)
    .on("click", (event, d) => onSelect(d.data.fqdn))
    .on("mouseenter", (event, d) => {
      const node = model.byId.get(d.data.fqdn);
      showTooltip(
        event,
        rows(escapeHtml(node.id), [
          ["Queries", formatCount(node.n)],
          ["Share of domain", formatShare(node.share)],
          ["Queried directly", formatCount(node.own)],
          ["Hostnames", formatCount(node.hosts)],
          [color.metric.label, formatMetric(color.metric.kind, color.metric.value(node))],
        ])
      );
    })
    .on("mousemove", moveTooltip)
    .on("mouseleave", hideTooltip);

  cell
    .append("rect")
    .attr("width", (d) => Math.max(0, d.y1 - d.y0))
    .attr("height", (d) => Math.max(0, d.x1 - d.x0))
    .attr("rx", 3)
    .style("fill", (d) => color.fill(model.byId.get(d.data.fqdn)));

  const labelled = cell.filter((d) => d.x1 - d.x0 >= 16 && d.y1 - d.y0 >= 50);
  const text = labelled
    .append("text")
    .attr("x", 6)
    .attr("y", (d) => Math.min((d.x1 - d.x0) / 2, 13))
    .attr("dy", "0.35em");
  text
    .append("tspan")
    .attr("class", "cell-name")
    .text((d) => {
      const node = model.byId.get(d.data.fqdn);
      const chars = Math.floor((d.y1 - d.y0 - 12) / 7);
      return node.name.length > chars ? `${node.name.slice(0, Math.max(1, chars - 1))}…` : node.name;
    });
  text
    .filter((d) => d.y1 - d.y0 >= 150)
    .append("tspan")
    .attr("class", "cell-count")
    .attr("dx", 6)
    .text((d) => formatShare(d.value / hierarchy.value));

  return `${levels} levels; each band's height is its share of all ${formatCount(hierarchy.value)} queries. Click a band to select it.`;
}
