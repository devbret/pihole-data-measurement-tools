import { axisTitle, decadeTicks, drawXAxis, drawYAxis, prepareSvg } from "./axes.js";
import { duration, fmt, tickDuration } from "./format.js";

const MARGIN = { top: 16, right: 20, bottom: 54, left: 52 };
const HEIGHT = 320;

export function cdfSeries(bins, series) {
  return series.map((s) => {
    const total = d3.sum(bins, (b) => d3.sum(s.keys, (k) => b.counts[k] || 0));
    let cum = 0;
    const points = [{ x: bins[0].lo, p: 0 }];
    for (const b of bins) {
      cum += d3.sum(s.keys, (k) => b.counts[k] || 0);
      points.push({ x: b.hi, p: total ? (cum / total) * 100 : 0 });
    }
    return { ...s, total, points };
  });
}

export function createCdf(container, handlers) {
  const svg = d3.select(container).append("svg").attr("class", "chart-svg").attr("role", "img");

  function render(view) {
    const { series, domain } = view;
    const width = Math.max(300, container.clientWidth);
    const w = width - MARGIN.left - MARGIN.right;
    const h = HEIGHT - MARGIN.top - MARGIN.bottom;
    prepareSvg(svg, width, HEIGHT);
    svg.attr("aria-label", "Cumulative share of queries answered within each reply time");

    const x = d3.scaleLog().domain(domain).range([0, w]).clamp(true);
    const y = d3.scaleLinear().domain([0, 100]).range([h, 0]);
    const g = svg.append("g").attr("transform", `translate(${MARGIN.left},${MARGIN.top})`);

    drawYAxis(g, y, w, [0, 25, 50, 75, 100], (v) => `${v}%`);
    drawXAxis(g, x, h, decadeTicks(domain), tickDuration);
    axisTitle(g, "Answered within (log scale)", w / 2, h + 44);

    const line = d3
      .line()
      .x((d) => x(d.x))
      .y((d) => y(d.p))
      .curve(d3.curveMonotoneX);

    g.append("g")
      .selectAll("path")
      .data(series)
      .join("path")
      .attr("class", (s) => `cdf-line${s.key === "all" ? " is-all" : ""}`)
      .style("stroke", (s) => s.color)
      .attr("d", (s) => line(s.points));

    const cursor = g.append("g").attr("class", "cursor").style("display", "none");
    cursor.append("line").attr("class", "cursor-line").attr("y1", 0).attr("y2", h);
    const dots = cursor
      .selectAll("circle")
      .data(series)
      .join("circle")
      .attr("class", "dot")
      .attr("r", 4)
      .style("fill", (s) => s.color);

    const edges = series[0].points.map((p) => p.x);
    const nearest = (px) => {
      const xv = x.invert(px);
      const i = d3.bisector((d) => d).center(edges, xv);
      return Math.max(1, Math.min(edges.length - 1, i));
    };

    function move(i, point) {
      const px = x(edges[i]);
      cursor.style("display", null);
      cursor.select(".cursor-line").attr("x1", px).attr("x2", px);
      dots.attr("cx", px).attr("cy", (s) => y(s.points[i].p));
      handlers.onHover({ at: edges[i], rows: series.map((s) => ({ ...s, p: s.points[i].p })) }, point);
    }

    g.append("rect")
      .attr("class", "hit")
      .attr("width", w)
      .attr("height", h)
      .attr("tabindex", 0)
      .attr("aria-label", "Cumulative distribution; use arrow keys to move")
      .on("mousemove", (event) => move(nearest(d3.pointer(event)[0]), { x: event.clientX, y: event.clientY }))
      .on("mouseleave blur", () => {
        cursor.style("display", "none");
        handlers.onLeave();
      })
      .on("keydown", function (event) {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        const current = Number(this.dataset.index || Math.floor(edges.length / 2));
        const next = Math.max(1, Math.min(edges.length - 1, current + (event.key === "ArrowRight" ? 1 : -1)));
        this.dataset.index = next;
        const r = this.getBoundingClientRect();
        move(next, { x: r.left + x(edges[next]), y: r.top + 20 });
      });
  }

  return { render };
}

export function cdfTooltip({ at, rows }) {
  return `<div class="tt-title">Answered within ${duration(at)}</div>
    <dl class="tt-facts">${rows
      .map(
        (r) =>
          `<dt><span class="key"><span class="key-line" style="background:${r.color}"></span>${r.label}</span></dt><dd>${fmt.pct(r.p, r.p > 99 ? 2 : 1)}</dd>`,
      )
      .join("")}</dl>`;
}
