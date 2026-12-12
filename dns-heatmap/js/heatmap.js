import { DAYS, DAY_SHORT } from "./config.js";
import { fmt } from "./format.js";
import { metricValue } from "./metrics.js";

function topRoundedBar(x, y, w, h, r) {
  if (h <= 0 || w <= 0) return "";
  const rr = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}

function rightRoundedBar(x, y, w, h, r) {
  if (h <= 0 || w <= 0) return "";
  const rr = Math.min(r, h / 2, w);
  return `M${x},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h - rr}Q${x + w},${y + h} ${x + w - rr},${y + h}H${x}Z`;
}

export function createHeatmap(container, handlers) {
  let view = null;
  let geom = null;
  let focus = null;
  let pinned = null;
  let refs = {};

  function cellAt(di, slot) {
    return geom.grid[di * geom.cols + slot];
  }

  function placeOutline(sel, cell) {
    if (!cell) {
      sel.attr("display", "none");
      return;
    }
    sel
      .attr("display", null)
      .attr("x", cell.slot * geom.cellW + geom.gap / 2 - 1)
      .attr("y", cell.di * geom.cellH + geom.gap / 2 - 1)
      .attr("width", Math.max(geom.cellW - geom.gap, 1) + 2)
      .attr("height", geom.cellH - geom.gap + 2);
  }

  function hover(cell, event) {
    focus = cell;
    placeOutline(refs.hoverOutline, cell);
    refs.topBars.classed("is-dim", (d) => d.slot !== cell.slot);
    refs.dayBars.classed("is-dim", (d) => d.day !== cell.day);
    refs.dayLabels.classed("is-active", (d) => d === cell.day);
    handlers.onHover(cell, event);
  }

  function leave() {
    placeOutline(refs.hoverOutline, null);
    refs.topBars.classed("is-dim", false);
    refs.dayBars.classed("is-dim", false);
    refs.dayLabels.classed("is-active", false);
    handlers.onLeave();
  }

  function render(nextView) {
    view = nextView;
    container.replaceChildren();

    const W = Math.max(container.clientWidth, 320);
    const narrow = W < 760;
    const m = {
      top: 92,
      right: narrow ? 70 : 150,
      bottom: 40,
      left: narrow ? 48 : 104,
    };
    const cols = 1440 / view.res;
    const gridW = W - m.left - m.right;
    const cellW = gridW / cols;
    const cellH = narrow ? 30 : 42;
    const gridH = cellH * 7;
    const gap = view.res === 10 ? (cellW >= 5 ? 1 : 0) : 2;
    const radius = cellW > 10 ? 3 : cellW > 5 ? 1.5 : 0;
    const metric = view.metric;

    const resBlock = view.data.resolutions[view.res];
    const grid = DAYS.flatMap((day, di) =>
      d3.range(cols).map((slot) => {
        const record = resBlock.cells.get(`${day}|${slot}`) || null;
        return {
          day,
          di,
          slot,
          record,
          value: metricValue(metric, record, view.data.occ[day]),
        };
      }),
    );
    geom = { cols, cellW, cellH, gap, gridW, gridH, grid };

    const svg = d3
      .select(container)
      .append("svg")
      .attr("class", "heatmap-svg")
      .attr("width", W)
      .attr("height", m.top + gridH + m.bottom)
      .attr("role", "img")
      .attr("aria-label", `${metric.label} by weekday and time of day`);

    const g = svg.append("g").attr("transform", `translate(${m.left},${m.top})`);

    const topData = d3.range(cols).map((slot) => ({
      slot,
      value: metricValue(metric, resBlock.slots.get(slot), view.data.totalDays),
    }));
    const topMax = d3.max(topData, (d) => d.value) || 1;
    const topH = 58;
    const topBase = -14;
    const topY = d3.scaleLinear().domain([0, topMax]).range([0, topH]);
    const top = g.append("g").attr("class", "marginal marginal-top");

    top
      .append("line")
      .attr("class", "baseline")
      .attr("x1", 0)
      .attr("x2", gridW)
      .attr("y1", topBase + 0.5)
      .attr("y2", topBase + 0.5);

    refs.topBars = top
      .selectAll("path.bar")
      .data(topData)
      .join("path")
      .attr("class", "bar")
      .attr("d", (d) => {
        if (d.value == null) return "";
        const h = topY(d.value);
        return topRoundedBar(d.slot * cellW + gap / 2, topBase - h, Math.max(cellW - gap, 0.6), h, 2);
      });

    if (!narrow) {
      top
        .append("text")
        .attr("class", "axis-title")
        .attr("x", -12)
        .attr("y", topBase - topH + 10)
        .attr("text-anchor", "end")
        .text("By time of day");
      top
        .append("text")
        .attr("class", "axis-note")
        .attr("x", -12)
        .attr("y", topBase - topH + 26)
        .attr("text-anchor", "end")
        .text(`peak ${fmt.compact(topMax)}`);
    }

    const dayData = DAYS.map((day) => ({
      day,
      value: metricValue(metric, view.data.days.get(day), view.data.occ[day]),
    }));
    const dayMax = d3.max(dayData, (d) => d.value) || 1;
    const dayX0 = gridW + 14;
    const dayBarMax = narrow ? m.right - 22 : m.right - 70;
    const dayX = d3.scaleLinear().domain([0, dayMax]).range([0, dayBarMax]);
    const side = g.append("g").attr("class", "marginal marginal-side");

    side
      .append("line")
      .attr("class", "baseline")
      .attr("x1", dayX0 - 0.5)
      .attr("x2", dayX0 - 0.5)
      .attr("y1", 0)
      .attr("y2", gridH);

    const barH = Math.min(cellH - 14, 18);
    refs.dayBars = side
      .selectAll("g.day-bar")
      .data(dayData)
      .join("g")
      .attr("class", "day-bar")
      .attr("transform", (d, i) => `translate(${dayX0},${i * cellH + (cellH - barH) / 2})`);

    refs.dayBars
      .append("path")
      .attr("class", "bar")
      .attr("d", (d) => (d.value == null ? "" : rightRoundedBar(0, 0, Math.max(dayX(d.value), 1), barH, 3)));

    if (!narrow) {
      refs.dayBars
        .append("text")
        .attr("class", "bar-label")
        .attr("x", (d) => (d.value == null ? 4 : dayX(d.value) + 6))
        .attr("y", barH / 2)
        .attr("dominant-baseline", "central")
        .text((d) => (d.value == null ? "–" : fmt.compact(d.value)));

      side
        .append("text")
        .attr("class", "axis-title")
        .attr("x", dayX0)
        .attr("y", -8)
        .text("By weekday");
    }

    refs.dayLabels = g
      .append("g")
      .attr("class", "day-labels")
      .selectAll("text")
      .data(DAYS)
      .join("text")
      .attr("class", "day-label")
      .attr("x", -12)
      .attr("y", (d, i) => i * cellH + cellH / 2)
      .attr("text-anchor", "end")
      .attr("dominant-baseline", "central")
      .text((d, i) => (narrow ? DAY_SHORT[i] : d));

    const hourStep = gridW < 520 ? 6 : gridW < 900 ? 3 : 2;
    const hours = d3.range(0, 25, hourStep);
    const timeAxis = g.append("g").attr("class", "time-axis").attr("transform", `translate(0,${gridH})`);
    timeAxis
      .selectAll("line")
      .data(hours)
      .join("line")
      .attr("class", "tick")
      .attr("x1", (h) => ((h * 60) / view.res) * cellW)
      .attr("x2", (h) => ((h * 60) / view.res) * cellW)
      .attr("y1", 4)
      .attr("y2", 9);
    timeAxis
      .selectAll("text")
      .data(hours)
      .join("text")
      .attr("class", "tick-label")
      .attr("x", (h) => ((h * 60) / view.res) * cellW)
      .attr("y", 24)
      .attr("text-anchor", (h) => (h === 0 ? "start" : h === 24 ? "end" : "middle"))
      .text((h) => `${String(h).padStart(2, "0")}:00`);

    refs.cells = g
      .append("g")
      .attr("class", "cells")
      .selectAll("rect")
      .data(grid)
      .join("rect")
      .attr("class", "cell")
      .attr("x", (d) => d.slot * cellW + gap / 2)
      .attr("y", (d) => d.di * cellH + gap / 2)
      .attr("width", Math.max(cellW - gap, 0.6))
      .attr("height", cellH - gap)
      .attr("rx", radius)
      .attr("fill", (d) => (d.value == null ? "var(--empty)" : view.color(d.value)));

    refs.pinOutline = g.append("rect").attr("class", "outline outline-pinned").attr("rx", radius + 1);
    refs.hoverOutline = g.append("rect").attr("class", "outline outline-hover").attr("rx", radius + 1);
    placeOutline(refs.hoverOutline, null);
    placePinned();

    const overlay = g
      .append("rect")
      .attr("class", "overlay")
      .attr("width", gridW)
      .attr("height", gridH)
      .attr("tabindex", 0)
      .attr("aria-label", "Heatmap cells. Use arrow keys to move and Enter to pin details.");

    const locate = (event) => {
      const [px, py] = d3.pointer(event, g.node());
      const slot = Math.min(cols - 1, Math.max(0, Math.floor(px / cellW)));
      const di = Math.min(6, Math.max(0, Math.floor(py / cellH)));
      return cellAt(di, slot);
    };

    overlay
      .on("pointermove", (event) => hover(locate(event), event))
      .on("pointerleave", leave)
      .on("click", (event) => handlers.onPin(locate(event)))
      .on("focus", () => {
        const cell = focus || cellAt(0, 0);
        hover(cell, null);
      })
      .on("blur", leave)
      .on("keydown", (event) => {
        const cell = focus || cellAt(0, 0);
        const moves = {
          ArrowLeft: [0, -1],
          ArrowRight: [0, 1],
          ArrowUp: [-1, 0],
          ArrowDown: [1, 0],
        };
        if (moves[event.key]) {
          event.preventDefault();
          const [dd, ds] = moves[event.key];
          const di = (cell.di + dd + 7) % 7;
          const slot = (cell.slot + ds + cols) % cols;
          hover(cellAt(di, slot), null);
        } else if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          handlers.onPin(cell);
        } else if (event.key === "Escape") {
          handlers.onPin(null);
        }
      });

    refs.overlayNode = overlay.node();
    focus = null;
  }

  function placePinned() {
    if (!geom || !refs.pinOutline) return;
    const cell = pinned ? cellAt(DAYS.indexOf(pinned.day), Math.floor(pinned.minute / view.res)) : null;
    placeOutline(refs.pinOutline, cell);
  }

  function setPinned(next) {
    pinned = next;
    placePinned();
  }

  function highlightDay(day) {
    if (!refs.cells) return;
    refs.cells.classed("is-faded", (d) => day != null && d.day !== day);
    refs.dayBars.classed("is-dim", (d) => day != null && d.day !== day);
    refs.dayLabels.classed("is-active", (d) => d === day);
  }

  function cellFor(day, minute) {
    return cellAt(DAYS.indexOf(day), Math.floor(minute / view.res));
  }

  function anchorRect() {
    return refs.overlayNode ? refs.overlayNode.getBoundingClientRect() : null;
  }

  return { render, setPinned, highlightDay, cellFor, anchorRect, get geometry() { return geom; } };
}
