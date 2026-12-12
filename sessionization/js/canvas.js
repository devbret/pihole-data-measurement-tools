export function createCanvas(chartEl) {
  const width = chartEl.clientWidth;
  const height = chartEl.clientHeight;

  const svg = d3
    .select(chartEl)
    .append("svg")
    .attr("viewBox", [0, 0, width, height])
    .attr("preserveAspectRatio", "xMidYMid meet");

  const gZoom = svg.append("g").attr("class", "zoom-layer");

  return { svg, gZoom, width, height };
}
