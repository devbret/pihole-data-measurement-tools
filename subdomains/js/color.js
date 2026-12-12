import { COLOR_METRICS } from "./config.js";

function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export function makeColor(metricKey, nodes) {
  const metric = COLOR_METRICS[metricKey];
  const values = nodes.map(metric.value).filter((v) => v != null && Number.isFinite(v));
  const interpolate = d3.interpolateLab(cssVar("--seq-low"), cssVar("--seq-high"));
  const none = cssVar("--none");
  let domain;
  let scale;

  if (metric.scale === "log") {
    const positive = values.filter((v) => v > 0);
    domain = positive.length ? d3.extent(positive) : [1, 10];
    if (domain[0] === domain[1]) domain = [domain[0], domain[0] * 10];
    scale = d3.scaleLog().domain(domain).range([0, 1]).clamp(true);
  } else {
    const max = d3.max(values) || 1;
    domain = metric.kind === "share" ? [0, Math.max(max, 0.01)] : [0, max];
    scale = (metric.scale === "sqrt" ? d3.scaleSqrt() : d3.scaleLinear()).domain(domain).range([0, 1]).clamp(true);
  }

  const fillFor = (node) => {
    const v = metric.value(node);
    if (v == null || !Number.isFinite(v) || (metric.scale === "log" && v <= 0)) return none;
    return interpolate(scale(v));
  };

  return { metric, domain, interpolate, fill: fillFor, none };
}

export function renderLegend(element, color) {
  const { metric, domain, interpolate } = color;
  const stops = d3.range(0, 1.0001, 0.1).map((t) => `${interpolate(t)} ${t * 100}%`).join(", ");
  const format = metric.kind === "share" ? d3.format(".0%") : metric.kind === "duration" ? null : d3.format("~s");
  const label = (v) => (format ? format(v) : v < 1 ? `${d3.format(".3~r")(v * 1000)} ms` : `${d3.format(".3~r")(v)} s`);
  element.innerHTML = `
    <span class="legend-title">Color: ${metric.label}</span>
    <span class="legend-scale">
      <span class="legend-ramp" style="background: linear-gradient(to right, ${stops})"></span>
      <span class="legend-ticks"><i>${label(domain[0])}</i><i>${label(domain[1])}</i></span>
    </span>
    <span class="legend-none"><i class="swatch-none"></i>no data</span>
    <span class="legend-none"><i class="swatch-ghost"></i>never queried directly</span>`;
}
