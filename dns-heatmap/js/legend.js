import { fmt } from "./format.js";

const WIDTH = 240;
const HEIGHT = 10;

const AXIS_SCALES = {
  linear: d3.scaleLinear,
  sqrt: d3.scaleSqrt,
  log: () => d3.scaleSymlog().constant(1),
};

function logTicks(max) {
  const ticks = [0];
  for (let p = 1; p <= max; p *= 10) ticks.push(p);
  if (ticks.length > 6) return ticks.filter((t, i) => i % 2 === 0);
  return ticks;
}

export function renderLegend(el, color, scaleType, metric) {
  el.replaceChildren();
  const [min, max] = color.domain();
  const axisScale = AXIS_SCALES[scaleType]().domain([min, max]).range([0, WIDTH]);

  const svg = d3
    .select(el)
    .append("svg")
    .attr("width", WIDTH + 120)
    .attr("height", 44)
    .attr("aria-hidden", "true");

  const id = "legend-gradient";
  const gradient = svg.append("defs").append("linearGradient").attr("id", id);
  d3.range(0, 1.0001, 0.05).forEach((t) => {
    gradient
      .append("stop")
      .attr("offset", `${t * 100}%`)
      .attr("stop-color", color(axisScale.invert(t * WIDTH)));
  });

  const g = svg.append("g").attr("transform", "translate(8,6)");
  g.append("rect")
    .attr("class", "legend-ramp")
    .attr("width", WIDTH)
    .attr("height", HEIGHT)
    .attr("rx", 3)
    .attr("fill", `url(#${id})`);

  const ticks =
    scaleType === "log"
      ? logTicks(max).filter((t) => t >= min && t <= max)
      : axisScale.ticks(4);

  const tick = g
    .selectAll("g.tick")
    .data(ticks)
    .join("g")
    .attr("class", "tick")
    .attr("transform", (d) => `translate(${axisScale(d)},0)`);
  tick.append("line").attr("y1", HEIGHT).attr("y2", HEIGHT + 4);
  tick
    .append("text")
    .attr("class", "tick-label")
    .attr("y", HEIGHT + 17)
    .attr("text-anchor", "middle")
    .text((d) => (metric.format === fmt.pct ? fmt.pct(d) : fmt.compact(d)));

  const empty = g.append("g").attr("transform", `translate(${WIDTH + 22},0)`);
  empty.append("rect").attr("class", "legend-empty").attr("width", 14).attr("height", HEIGHT).attr("rx", 3);
  empty
    .append("text")
    .attr("class", "tick-label")
    .attr("x", 20)
    .attr("y", HEIGHT / 2)
    .attr("dominant-baseline", "central")
    .text("No data");
}
