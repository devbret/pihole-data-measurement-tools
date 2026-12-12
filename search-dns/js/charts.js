import { OUTCOMES } from "./config.js";
import { fmt, formatDay, formatShortDay, hourLabel, share } from "./format.js";
import { factList, swatchRow } from "./tooltip.js";

const GAP = 2;

function topRoundedRect(x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h));
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}

function frame(el, height, margin) {
  const width = Math.max(260, el.clientWidth);
  const svg = d3
    .select(el)
    .html("")
    .append("svg")
    .attr("class", "chart-svg")
    .attr("width", width)
    .attr("height", height)
    .attr("viewBox", `0 0 ${width} ${height}`);
  return { svg, width, inner: { w: width - margin.left - margin.right, h: height - margin.top - margin.bottom } };
}

function yAxis(g, y, width, ticks) {
  const axis = g.append("g").attr("class", "y-grid");
  for (const t of y.ticks(ticks)) {
    axis.append("line").attr("class", t === 0 ? "baseline" : "gridline").attr("x1", 0).attr("x2", width).attr("y1", y(t)).attr("y2", y(t));
    axis.append("text").attr("class", "tick-label").attr("x", -8).attr("y", y(t)).attr("dy", "0.32em").attr("text-anchor", "end").text(fmt.compact(t));
  }
}

function hoverDim(bars, active) {
  bars.classed("is-dim", (_, i) => active != null && i !== active);
}

export function renderTimeline(el, days, dayDates, tooltip, { height = 240, compact = false } = {}) {
  const margin = { top: 10, right: 8, bottom: 26, left: compact ? 40 : 48 };
  const { svg, inner } = frame(el, height, margin);
  const series = dayDates.map((date, i) => {
    const counts = days[i] || [0, 0, 0, 0];
    return { date, i, counts, total: counts[0] + counts[1] + counts[2] + counts[3] };
  });

  const x = d3.scaleBand().domain(series.map((d) => d.i)).range([0, inner.w]).padding(0);
  const max = d3.max(series, (d) => d.total) || 1;
  const y = d3.scaleLinear().domain([0, max]).nice(4).range([inner.h, 0]);
  const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

  yAxis(g, y, inner.w, compact ? 3 : 4);

  const barW = Math.max(1, x.bandwidth() - (x.bandwidth() > 4 ? GAP : 0));
  const columns = g
    .append("g")
    .selectAll("g")
    .data(series)
    .join("g")
    .attr("class", "column")
    .attr("transform", (d) => `translate(${x(d.i) + (x.bandwidth() - barW) / 2},0)`);

  columns.each(function (d) {
    const col = d3.select(this);
    const visible = OUTCOMES.map((o, k) => ({ o, k, v: d.counts[k] })).filter((s) => s.v > 0);
    let cum = 0;
    visible.forEach((s, idx) => {
      const top = y(cum + s.v);
      const bottom = y(cum);
      cum += s.v;
      const h = bottom - top - (idx > 0 ? GAP : 0);
      if (h <= 0) return;
      const isTop = idx === visible.length - 1;
      col
        .append("path")
        .attr("class", "bar")
        .attr("fill", s.o.color)
        .attr("d", isTop ? topRoundedRect(0, top, barW, h, 4) : `M0,${top}h${barW}v${h}h${-barW}Z`);
    });
  });

  const tickEvery = Math.max(1, Math.ceil(series.length / Math.max(2, Math.floor(inner.w / 80))));
  const xa = g.append("g").attr("transform", `translate(0,${inner.h})`);
  series
    .filter((d) => d.i % tickEvery === 0)
    .forEach((d) => {
      xa.append("text")
        .attr("class", "tick-label")
        .attr("x", x(d.i) + x.bandwidth() / 2)
        .attr("y", 18)
        .attr("text-anchor", "middle")
        .text(formatShortDay(d.date));
    });

  g.append("g")
    .selectAll("rect")
    .data(series)
    .join("rect")
    .attr("class", "hit")
    .attr("x", (d) => x(d.i))
    .attr("y", 0)
    .attr("width", x.bandwidth())
    .attr("height", inner.h)
    .on("pointermove", (event, d) => {
      hoverDim(columns, d.i);
      const rows = OUTCOMES.map((o, k) => swatchRow(o.color, o.label, `${fmt.int(d.counts[k])} <span class="muted">${fmt.pct(share(d.counts[k], d.total))}</span>`));
      tooltip.show(
        `<div class="tt-title">${formatDay(d.date)}</div><div class="tt-value">${fmt.int(d.total)}<span class="tt-unit">queries</span></div>${factList(rows)}`,
        { x: event.clientX, y: event.clientY },
      );
    })
    .on("pointerleave", () => {
      hoverDim(columns, null);
      tooltip.hide();
    });
}

export function renderHours(el, hours, tooltip, { height = 200, compact = false, fill = false } = {}) {
  const margin = { top: 16, right: 8, bottom: 26, left: compact ? 40 : 48 };
  const { svg, inner } = frame(el, fill ? Math.max(height, el.clientHeight) : height, margin);
  const total = d3.sum(hours);
  const data = hours.map((v, h) => ({ h, v }));
  const x = d3.scaleBand().domain(d3.range(24)).range([0, inner.w]).padding(0);
  const y = d3.scaleLinear().domain([0, d3.max(hours) || 1]).nice(4).range([inner.h, 0]);
  const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);
  yAxis(g, y, inner.w, compact ? 3 : 4);

  const barW = Math.max(1, x.bandwidth() - GAP);
  const peak = d3.maxIndex(hours);
  const bars = g
    .append("g")
    .selectAll("path")
    .data(data)
    .join("path")
    .attr("class", "bar")
    .attr("fill", "var(--s1)")
    .attr("d", (d) => {
      const h = inner.h - y(d.v);
      return h > 0 ? topRoundedRect(x(d.h) + GAP / 2, y(d.v), barW, h, 4) : "";
    });

  const xa = g.append("g").attr("transform", `translate(0,${inner.h})`);
  const step = inner.w < 360 ? 6 : 3;
  for (let h = 0; h < 24; h += step) {
    xa.append("text").attr("class", "tick-label").attr("x", x(h) + x.bandwidth() / 2).attr("y", 18).attr("text-anchor", "middle").text(hourLabel(h));
  }

  if (total && !compact) {
    g.append("text")
      .attr("class", "bar-label")
      .attr("x", x(peak) + x.bandwidth() / 2)
      .attr("y", y(hours[peak]) - 6)
      .attr("text-anchor", "middle")
      .text("peak");
  }

  g.append("g")
    .selectAll("rect")
    .data(data)
    .join("rect")
    .attr("class", "hit")
    .attr("x", (d) => x(d.h))
    .attr("y", 0)
    .attr("width", x.bandwidth())
    .attr("height", inner.h)
    .on("pointermove", (event, d) => {
      hoverDim(bars, d.h);
      tooltip.show(
        `<div class="tt-title">${hourLabel(d.h)}–${hourLabel((d.h + 1) % 24)}</div><div class="tt-value">${fmt.int(d.v)}<span class="tt-unit">queries</span></div>${factList([
          ["Share of matches", fmt.pct(share(d.v, total))],
          ["Rank", `${hours.filter((v) => v > d.v).length + 1} of 24`],
        ])}`,
        { x: event.clientX, y: event.clientY },
      );
    })
    .on("pointerleave", () => {
      hoverDim(bars, null);
      tooltip.hide();
    });
}

export function outcomeLegend(counts) {
  return OUTCOMES.map(
    (o, k) => `<span class="legend-item"><span class="swatch" style="background:${o.color}"></span>${o.label}${counts ? ` <span class="muted">${fmt.compact(counts[k])}</span>` : ""}</span>`,
  ).join("");
}

export function outcomeStrip(outcomes) {
  const total = d3.sum(outcomes) || 1;
  return `<div class="strip" role="img" aria-label="${OUTCOMES.map((o, k) => `${o.label} ${fmt.pct(share(outcomes[k], total))}`).join(", ")}">${OUTCOMES.map((o, k) =>
    outcomes[k] ? `<span style="flex-grow:${outcomes[k] / total};background:${o.color}" title="${o.label}: ${fmt.int(outcomes[k])}"></span>` : "",
  ).join("")}</div>`;
}
