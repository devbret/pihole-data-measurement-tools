import { missingRuns } from "./data.js";
import { duration, escapeHtml, fmt, hourLabel } from "./format.js";
import { swatchRow } from "./tooltip.js";

const MARGIN = { top: 26, right: 24, bottom: 30, left: 56 };
const FOCUS_HEIGHT = 380;
const CONTEXT_HEIGHT = 76;

function seriesValue(view, d, key) {
  if (view.kind === "stack" && view.normalize) return d.queries ? (d[key] / d.queries) * 100 : null;
  return d[key];
}

export function tooltipHtml(d, view, series) {
  if (d.missing) {
    return `<div class="tt-title">${escapeHtml(hourLabel(d.date))}</div><p class="muted tt-empty">No queries recorded in this hour.</p>`;
  }
  const rows = series.map((s) => swatchRow(s.color, s.label, view.format(seriesValue(view, d, s.key)))).join("");
  const top = d.top_domain
    ? `<div class="tt-sub">Top domain</div><div class="tt-domain"><span>${escapeHtml(d.top_domain[0])}</span><span class="muted">${fmt.int(d.top_domain[1])}</span></div>`
    : "";
  return `
    <div class="tt-title">${escapeHtml(hourLabel(d.date))}</div>
    <div class="tt-value">${fmt.int(d.queries)}<span class="tt-unit">queries</span></div>
    <dl class="tt-facts">${rows}</dl>
    <dl class="tt-facts tt-extra">
      <dt>Blocked</dt><dd>${fmt.pct(d.blocked_pct)}</dd>
      <dt>Clients · domains</dt><dd>${fmt.int(d.clients)} · ${fmt.int(d.domains)}</dd>
      <dt>Upstream median</dt><dd>${fmt.ms(d.upstream_median_ms)}</dd>
    </dl>
    ${top}
    <div class="tt-hint">Click to pin this hour</div>`;
}

export function createTimeline(focusEl, contextEl, handlers) {
  const focusSvg = d3.select(focusEl).append("svg").attr("class", "chart-svg");
  const contextSvg = d3.select(contextEl).append("svg").attr("class", "chart-svg");
  let hours = [];
  let xContext = null;
  let brush = null;
  let brushG = null;
  let fullRange = null;

  const width = () => Math.max(360, focusEl.clientWidth);

  function setBrush(range) {
    if (!brushG) return;
    const isFull = range[0] <= fullRange[0] && range[1] >= fullRange[1];
    brushG.call(brush.move, isFull ? null : range.map((t) => xContext(new Date(t * 1000))));
  }

  function renderContext(data, range) {
    hours = data;
    fullRange = [hours[0].t, hours[hours.length - 1].t];
    const w = width();
    const innerW = w - MARGIN.left - MARGIN.right;
    const innerH = CONTEXT_HEIGHT - 24;
    contextSvg.attr("width", w).attr("height", CONTEXT_HEIGHT).selectAll("*").remove();

    const g = contextSvg.append("g").attr("transform", `translate(${MARGIN.left},4)`);
    xContext = d3.scaleTime().domain(d3.extent(hours, (d) => d.date)).range([0, innerW]);
    const y = d3
      .scaleLinear()
      .domain([0, d3.max(hours, (d) => d.queries) || 1])
      .range([innerH, 0]);

    g.append("rect").attr("class", "context-bg").attr("width", innerW).attr("height", innerH).attr("rx", 4);
    g.append("path")
      .datum(hours)
      .attr("class", "context-area")
      .attr(
        "d",
        d3
          .area()
          .x((d) => xContext(d.date))
          .y0(innerH)
          .y1((d) => y(d.queries)),
      );

    g.append("g")
      .attr("class", "axis")
      .attr("transform", `translate(0,${innerH})`)
      .call(d3.axisBottom(xContext).ticks(Math.max(2, innerW / 120)).tickSizeOuter(0));

    brush = d3
      .brushX()
      .extent([
        [0, 0],
        [innerW, innerH],
      ])
      .on("brush end", (event) => {
        if (!event.sourceEvent) return;
        if (!event.selection) {
          if (event.type === "end") handlers.onBrush(null);
          return;
        }
        const [a, b] = event.selection.map((px) => xContext.invert(px).getTime() / 1000);
        handlers.onBrush([Math.floor(a / 3600) * 3600, Math.ceil(b / 3600) * 3600]);
      });
    brushG = g.append("g").attr("class", "brush").call(brush);
    setBrush(range);
  }

  function renderFocus({ view, hidden, log, range, pinned }) {
    const w = width();
    const innerW = w - MARGIN.left - MARGIN.right;
    const innerH = FOCUS_HEIGHT - MARGIN.top - MARGIN.bottom;
    focusSvg.attr("width", w).attr("height", FOCUS_HEIGHT).selectAll("*").remove();

    const visible = hours.filter((d) => d.t >= range[0] && d.t <= range[1]);
    const series = view.series.filter((s) => !hidden.has(s.key));
    const g = focusSvg.append("g").attr("transform", `translate(${MARGIN.left},${MARGIN.top})`);
    const x = d3
      .scaleTime()
      .domain([new Date(range[0] * 1000), new Date(range[1] * 1000)])
      .range([0, innerW]);

    const clipId = `clip-${Math.random().toString(36).slice(2)}`;
    focusSvg
      .append("defs")
      .append("clipPath")
      .attr("id", clipId)
      .append("rect")
      .attr("width", innerW)
      .attr("height", innerH + 1);

    let y;
    let stacked = null;
    const useLog = view.logable && log;
    const defined = (v) => v != null && (!useLog || v > 0);

    if (view.kind === "stack") {
      stacked = d3
        .stack()
        .keys(series.map((s) => s.key))
        .value((d, key) => seriesValue(view, d, key) || 0)(visible);
      const top = view.normalize ? 100 : d3.max(stacked.length ? stacked[stacked.length - 1] : [], (p) => p[1]) || 1;
      y = d3.scaleLinear().domain([0, top]).nice().range([innerH, 0]);
    } else {
      const values = series.flatMap((s) => visible.map((d) => d[s.key]).filter(defined));
      const max = d3.max(values) || 1;
      if (useLog) {
        const min = d3.min(values) || 0.01;
        y = d3
          .scaleLog()
          .domain([Math.max(0.001, min), max])
          .nice()
          .clamp(true)
          .range([innerH, 0]);
      } else {
        y = d3
          .scaleLinear()
          .domain([0, max * 1.05])
          .nice()
          .range([innerH, 0]);
      }
    }

    const yTicks = useLog ? y.ticks(5).filter((v, i, arr) => arr.length <= 8 || /^[125]/.test(String(v))) : y.ticks(6);
    g.append("g")
      .attr("class", "grid")
      .selectAll("line")
      .data(yTicks)
      .join("line")
      .attr("x1", 0)
      .attr("x2", innerW)
      .attr("y1", (v) => y(v))
      .attr("y2", (v) => y(v));

    g.append("g")
      .attr("class", "axis y-axis")
      .call(d3.axisLeft(y).tickValues(yTicks).tickFormat(view.tick).tickSize(0).tickPadding(8))
      .call((s) => s.select(".domain").remove());

    g.append("text").attr("class", "axis-title").attr("x", -MARGIN.left + 4).attr("y", -12).text(view.yLabel);

    const plot = g.append("g").attr("clip-path", `url(#${clipId})`);

    missingRuns(visible).forEach((run) => {
      const x0 = x(run.from.date);
      const x1 = x(new Date(run.to.date.getTime() + 3600e3));
      plot
        .append("rect")
        .attr("class", "gap")
        .attr("x", x0)
        .attr("width", Math.max(1, x1 - x0))
        .attr("height", innerH)
        .append("title")
        .text(`No data for ${duration(run.length)}`);
      if (x1 - x0 > 56) {
        plot
          .append("text")
          .attr("class", "gap-label")
          .attr("x", (x0 + x1) / 2)
          .attr("y", 14)
          .text("No data");
      }
    });

    if (stacked) {
      const area = d3
        .area()
        .defined((p) => !p.data.missing)
        .x((p) => x(p.data.date))
        .y0((p) => y(p[0]))
        .y1((p) => y(p[1]))
        .curve(d3.curveMonotoneX);
      plot
        .selectAll(".band")
        .data(stacked)
        .join("path")
        .attr("class", "band")
        .style("fill", (d, i) => series[i].color)
        .attr("d", area);
    } else {
      series.forEach((s) => {
        const line = d3
          .line()
          .defined((d) => defined(d[s.key]))
          .x((d) => x(d.date))
          .y((d) => y(d[s.key]))
          .curve(view.step ? d3.curveStepAfter : d3.curveMonotoneX);
        plot.append("path").datum(visible).attr("class", "series-line").style("stroke", s.color).attr("d", line);
      });
    }

    g.append("g")
      .attr("class", "axis x-axis")
      .attr("transform", `translate(0,${innerH})`)
      .call(d3.axisBottom(x).ticks(Math.max(2, innerW / 110)).tickSizeOuter(0));

    if (pinned && pinned.t >= range[0] && pinned.t <= range[1]) {
      g.append("line")
        .attr("class", "pin-line")
        .attr("x1", x(pinned.date))
        .attr("x2", x(pinned.date))
        .attr("y1", 0)
        .attr("y2", innerH);
    }

    const hover = g.append("g").attr("class", "hover").style("display", "none");
    const crosshair = hover.append("line").attr("class", "crosshair").attr("y1", 0).attr("y2", innerH);
    const dots = hover
      .selectAll("circle")
      .data(series)
      .join("circle")
      .attr("class", "dot")
      .attr("r", 4.5)
      .style("fill", (s) => s.color);

    const bisect = d3.bisector((d) => d.date).center;
    const nearest = (event) => {
      if (!visible.length) return null;
      const [mx] = d3.pointer(event);
      return visible[bisect(visible, x.invert(mx))];
    };

    g.append("rect")
      .attr("class", "overlay")
      .attr("width", innerW)
      .attr("height", innerH)
      .on("pointermove", (event) => {
        const d = nearest(event);
        if (!d) return;
        const cx = x(d.date);
        hover.style("display", null);
        crosshair.attr("x1", cx).attr("x2", cx);
        dots
          .attr("cx", cx)
          .attr("cy", (s, i) => {
            if (d.missing) return -100;
            if (stacked) return y(stacked[i][visible.indexOf(d)][1]);
            return defined(d[s.key]) ? y(d[s.key]) : -100;
          });
        handlers.onHover(tooltipHtml(d, view, series), { x: event.clientX, y: event.clientY });
      })
      .on("pointerleave", () => {
        hover.style("display", "none");
        handlers.onLeave();
      })
      .on("click", (event) => {
        const d = nearest(event);
        if (d) handlers.onPin(d);
      });
  }

  return { renderContext, renderFocus, setBrush };
}
