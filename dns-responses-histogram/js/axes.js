export function decadeTicks([lo, hi]) {
  const ticks = [];
  for (let e = Math.ceil(Math.log10(lo) - 1e-9); 10 ** e <= hi * (1 + 1e-9); e++) ticks.push(10 ** e);
  return ticks;
}

export function roundedTop(x, y, w, h, r = 4) {
  const rr = Math.max(0, Math.min(r, w / 2, h));
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}

export function rectPath(x, y, w, h) {
  return `M${x},${y}h${w}v${h}h${-w}Z`;
}

export function prepareSvg(svg, width, height) {
  svg.attr("width", width).attr("height", height).attr("viewBox", `0 0 ${width} ${height}`);
  svg.selectAll("*").remove();
}

export function drawYAxis(g, y, width, ticks, format) {
  g.append("g")
    .attr("class", "grid")
    .selectAll("line")
    .data(ticks)
    .join("line")
    .attr("x1", 0)
    .attr("x2", width)
    .attr("y1", (d) => y(d))
    .attr("y2", (d) => y(d));

  g.append("g")
    .selectAll("text")
    .data(ticks)
    .join("text")
    .attr("class", "tick-label")
    .attr("x", -10)
    .attr("y", (d) => y(d))
    .attr("dy", "0.32em")
    .attr("text-anchor", "end")
    .text(format);
}

export function drawXAxis(g, x, height, ticks, format) {
  g.append("line").attr("class", "baseline").attr("x1", 0).attr("x2", x.range()[1]).attr("y1", height).attr("y2", height);
  const t = g
    .append("g")
    .selectAll("g")
    .data(ticks)
    .join("g")
    .attr("transform", (d) => `translate(${x(d)},${height})`);
  t.append("line").attr("class", "tick-mark").attr("y2", 5);
  t.append("text").attr("class", "tick-label").attr("y", 18).attr("text-anchor", "middle").text(format);
}

export function axisTitle(g, text, x, y, rotate = false) {
  g.append("text")
    .attr("class", "axis-title")
    .attr("text-anchor", "middle")
    .attr("transform", rotate ? `translate(${x},${y}) rotate(-90)` : `translate(${x},${y})`)
    .text(text);
}

export function placeLabels(items, width, rows) {
  const rowEnds = Array(rows).fill(-Infinity);
  return items
    .slice()
    .sort((a, b) => a.x - b.x)
    .map((item) => {
      const half = item.width / 2;
      const cx = Math.max(half, Math.min(width - half, item.x));
      let row = rowEnds.findIndex((end) => end + 6 <= cx - half);
      if (row === -1) row = rows - 1;
      rowEnds[row] = cx + half;
      return { ...item, cx, row };
    });
}
