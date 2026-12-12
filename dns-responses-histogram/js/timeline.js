import { axisTitle, drawXAxis, drawYAxis, prepareSvg, roundedTop } from "./axes.js";
import { QUANTILES, quantileColor, seriesColor } from "./config.js";
import { fmt, formatHour, parseDay, tickDuration } from "./format.js";

const MARGIN = { top: 16, right: 64, bottom: 40, left: 68 };
const LINE_H = 260;
const VOL_H = 70;
const PANEL_GAP = 40;

export function createTimeline(container, handlers) {
  const svg = d3.select(container).append("svg").attr("class", "chart-svg").attr("role", "img");

  function render(view) {
    const { rows, mode, scale } = view;
    const width = Math.max(340, container.clientWidth);
    const w = width - MARGIN.left - MARGIN.right;
    const height = MARGIN.top + LINE_H + PANEL_GAP + VOL_H + MARGIN.bottom;
    prepareSvg(svg, width, height);
    svg.attr("aria-label", `Upstream reply time percentiles by ${mode === "hour" ? "hour of day" : "date"}`);

    const xVal = (d) => (mode === "hour" ? d.key : parseDay(d.key));
    const x =
      mode === "hour"
        ? d3.scaleLinear().domain([0, 23]).range([0, w])
        : d3.scaleTime().domain(d3.extent(rows, xVal)).range([0, w]);

    const values = rows.flatMap((d) => QUANTILES.map((q) => d[q.key])).filter((v) => v != null && v > 0);
    const y =
      scale === "log"
        ? d3.scaleLog().domain([d3.min(values) * 0.8, d3.max(values) * 1.25]).range([LINE_H, 0])
        : d3.scaleLinear().domain([0, d3.max(values)]).nice().range([LINE_H, 0]);

    const g = svg.append("g").attr("transform", `translate(${MARGIN.left},${MARGIN.top})`);
    const yTicks = scale === "log" ? y.ticks(5).filter((t) => [1, 2, 5].includes(Math.round(t / 10 ** Math.floor(Math.log10(t) + 1e-9)))) : y.ticks(5);
    drawYAxis(g, y, w, yTicks, tickDuration);
    axisTitle(g, "Reply time", -MARGIN.left + 16, LINE_H / 2, true);
    g.append("line").attr("class", "baseline").attr("x1", 0).attr("x2", w).attr("y1", LINE_H).attr("y2", LINE_H);

    const line = d3
      .line()
      .defined((d) => d.v != null && d.v > 0)
      .x((d) => x(d.x))
      .y((d) => y(d.v))
      .curve(d3.curveMonotoneX);

    const ends = [];
    for (const q of QUANTILES) {
      const pts = rows.map((d) => ({ x: xVal(d), v: d[q.key] }));
      g.append("path").attr("class", "series-line").style("stroke", quantileColor(q.key)).attr("d", line(pts));
      const last = [...pts].reverse().find((p) => p.v != null && p.v > 0);
      if (last) ends.push({ q, y: y(last.v), x: x(last.x) });
    }
    ends.sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 14);
    for (const e of ends) {
      g.append("line").attr("class", "end-key").attr("x1", w + 8).attr("x2", w + 18).attr("y1", e.y).attr("y2", e.y).style("stroke", quantileColor(e.q.key));
      g.append("text").attr("class", "end-label").attr("x", w + 22).attr("y", e.y).attr("dy", "0.32em").text(e.q.label);
    }

    const vg = g.append("g").attr("transform", `translate(0,${LINE_H + PANEL_GAP})`);
    const vy = d3.scaleLinear().domain([0, d3.max(rows, (d) => d.forwarded) || 1]).nice(3).range([VOL_H, 0]);
    drawYAxis(vg, vy, w, vy.ticks(2), fmt.compact);
    vg.append("text").attr("class", "panel-title").attr("x", 0).attr("y", -10).text("Queries sent upstream");
    const step = mode === "hour" ? w / 23 : w / Math.max(1, rows.length - 1);
    const bw = Math.max(1, Math.min(24, step - 2));
    vg.append("g")
      .selectAll("path")
      .data(rows)
      .join("path")
      .attr("class", "bar vol-bar")
      .style("fill", seriesColor("forwarded"))
      .attr("d", (d) => {
        const top = vy(d.forwarded);
        return roundedTop(x(xVal(d)) - bw / 2, top, bw, Math.max(0, VOL_H - top), Math.min(4, bw / 2));
      });

    const xTicks =
      mode === "hour" ? [0, 3, 6, 9, 12, 15, 18, 21] : x.ticks(Math.max(2, Math.floor(w / 90)));
    drawXAxis(vg, x, VOL_H, xTicks, mode === "hour" ? formatHour : d3.timeFormat("%b %-d"));

    const totalH = LINE_H + PANEL_GAP + VOL_H;
    const cursor = g.append("g").attr("class", "cursor").style("display", "none");
    cursor.append("line").attr("class", "cursor-line").attr("y1", 0).attr("y2", totalH);
    const dots = cursor
      .selectAll("circle")
      .data(QUANTILES)
      .join("circle")
      .attr("class", "dot")
      .attr("r", 4)
      .style("fill", (q) => quantileColor(q.key));

    const xs = rows.map((d) => x(xVal(d)));
    function move(i, point) {
      const d = rows[i];
      cursor.style("display", null);
      cursor.select(".cursor-line").attr("x1", xs[i]).attr("x2", xs[i]);
      dots
        .attr("cx", xs[i])
        .attr("cy", (q) => (d[q.key] > 0 ? y(d[q.key]) : -100))
        .style("display", (q) => (d[q.key] > 0 ? null : "none"));
      vg.selectAll(".vol-bar").classed("is-dim", (_, j) => j !== i);
      handlers.onHover(d, point);
    }

    g.append("rect")
      .attr("class", "hit")
      .attr("x", -step / 2)
      .attr("width", w + step)
      .attr("height", totalH)
      .attr("tabindex", 0)
      .attr("aria-label", "Timeline; use arrow keys to move")
      .on("mousemove", (event) => {
        const px = d3.pointer(event)[0];
        move(d3.leastIndex(xs, (v) => Math.abs(v - px)), { x: event.clientX, y: event.clientY });
      })
      .on("mouseleave blur", () => {
        cursor.style("display", "none");
        vg.selectAll(".vol-bar").classed("is-dim", false);
        handlers.onLeave();
      })
      .on("keydown", function (event) {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        const current = this.dataset.index == null ? rows.length - 1 : Number(this.dataset.index);
        const next = Math.max(0, Math.min(rows.length - 1, current + (event.key === "ArrowRight" ? 1 : -1)));
        this.dataset.index = next;
        const r = this.getBoundingClientRect();
        move(next, { x: r.left + xs[next] + step / 2, y: r.top + 40 });
      });
  }

  return { render };
}
