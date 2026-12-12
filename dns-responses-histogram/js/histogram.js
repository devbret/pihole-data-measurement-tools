import { axisTitle, decadeTicks, drawXAxis, drawYAxis, placeLabels, prepareSvg, rectPath, roundedTop } from "./axes.js";
import { seriesColor } from "./config.js";
import { binSum } from "./data.js";
import { duration, fmt, tickDuration } from "./format.js";

const MARGIN = { top: 58, right: 24, bottom: 54, left: 68 };
const HEIGHT = 400;
const GAP = 2;
const LABEL_ROW = 15;

export function createHistogram(container, handlers) {
  const svg = d3.select(container).append("svg").attr("class", "chart-svg").attr("role", "img");
  let bars = null;

  function highlight(index) {
    if (!bars) return;
    bars.selectAll(".bar").classed("is-dim", function () {
      return index != null && Number(this.dataset.bin) !== index;
    });
  }

  function render(view) {
    const { bins, keys, isLog, refs } = view;
    const width = Math.max(340, container.clientWidth);
    const w = width - MARGIN.left - MARGIN.right;
    const h = HEIGHT - MARGIN.top - MARGIN.bottom;
    prepareSvg(svg, width, HEIGHT);
    svg.attr("aria-label", view.ariaLabel);

    const domain = [bins[0].lo, bins.at(-1).hi];
    const x = (isLog ? d3.scaleLog() : d3.scaleLinear()).domain(domain).range([0, w]);
    const value = (n) => (view.yMode === "pct" ? (n / view.denominator) * 100 : n);
    const max = value(d3.max(bins, (b) => binSum(b, keys)) || 1);
    const y = (view.yScale === "sqrt" ? d3.scaleSqrt() : d3.scaleLinear()).domain([0, max]).nice().range([h, 0]);

    const g = svg.append("g").attr("transform", `translate(${MARGIN.left},${MARGIN.top})`);
    const yFormat = view.yMode === "pct" ? (v) => `${d3.format(".3~r")(v)}%` : fmt.compact;
    drawYAxis(g, y, w, y.ticks(view.yScale === "sqrt" ? 6 : 5), yFormat);

    bars = g.append("g");
    for (const b of bins) {
      const x0 = x(b.lo) + GAP / 2;
      const bw = Math.max(1, x(b.hi) - x(b.lo) - GAP);
      const segs = [];
      let cum = 0;
      for (const k of keys) {
        const n = b.counts[k] || 0;
        if (!n) continue;
        segs.push({ k, y0: cum, y1: cum + n });
        cum += n;
      }
      segs.forEach((s, idx) => {
        const isTop = idx === segs.length - 1;
        const top = y(value(s.y1));
        const bottom = y(value(s.y0)) - (idx > 0 ? GAP : 0);
        const hh = bottom - top;
        if (hh < 0.5 && !isTop) return;
        const height = Math.max(hh, 1);
        bars
          .append("path")
          .attr("class", "bar")
          .attr("data-bin", b.i)
          .attr("d", isTop ? roundedTop(x0, bottom - height, bw, height) : rectPath(x0, top, bw, hh))
          .style("fill", seriesColor(s.k));
      });
    }

    const ticks = isLog ? decadeTicks(domain) : x.ticks(Math.min(10, Math.floor(w / 70)));
    drawXAxis(g, x, h, ticks, isLog ? tickDuration : (v) => `${v} ms`);
    axisTitle(g, isLog ? "Reply time (log scale)" : "Reply time", w / 2, h + 44);
    axisTitle(g, view.yMode === "pct" ? "Share of answered queries" : "Queries", -MARGIN.left + 16, h / 2, true);

    const visibleRefs = refs.filter((r) => r.value != null && r.value >= domain[0] && r.value <= domain[1]);
    const placed = placeLabels(
      visibleRefs.map((r) => {
        const text = `${r.approx ? "≈ " : ""}${r.label} ${duration(r.value)}`;
        return { ...r, text, x: x(r.value), width: text.length * 6.4 + 6 };
      }),
      w,
      3,
    );
    const refG = g.append("g").attr("class", "refs");
    for (const r of placed) {
      const ly = -MARGIN.top + 14 + r.row * LABEL_ROW;
      refG.append("line").attr("class", "ref-line").attr("x1", r.x).attr("x2", r.x).attr("y1", ly + 4).attr("y2", h);
      refG.append("text").attr("class", "ref-label").attr("x", r.cx).attr("y", ly).attr("text-anchor", "middle").text(r.text);
    }

    g.append("g")
      .selectAll("rect")
      .data(bins)
      .join("rect")
      .attr("class", "hit")
      .attr("x", (b) => x(b.lo))
      .attr("width", (b) => Math.max(1, x(b.hi) - x(b.lo)))
      .attr("y", 0)
      .attr("height", h)
      .attr("tabindex", 0)
      .attr("aria-label", (b) => `${duration(b.lo)} to ${duration(b.hi)}: ${fmt.int(binSum(b, keys))} queries`)
      .on("mouseenter mousemove", (event, b) => {
        highlight(b.i);
        handlers.onHover(b, { x: event.clientX, y: event.clientY });
      })
      .on("focus", function (event, b) {
        const r = this.getBoundingClientRect();
        highlight(b.i);
        handlers.onHover(b, { x: r.right, y: r.top + r.height / 2 });
      })
      .on("mouseleave blur", () => {
        highlight(null);
        handlers.onLeave();
      });
  }

  return { render };
}
