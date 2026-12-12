import {
  CLOUD_FONT,
  LAYOUT_SEED,
  MAX_FONT_SIZE,
  MIN_FONT_SIZE,
  ZOOM_EXTENT,
  ZOOM_STEP,
} from "./config.js";
import { domainTooltip } from "./domain-tooltip.js";
import { hideTooltip, moveTooltip, showTooltip } from "./tooltip.js";

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function sizeScale(type, extent, maxFont) {
  const domain = extent[0] === extent[1] ? [extent[0], extent[0] * 2 || 1] : extent;
  const scale =
    type === "log" ? d3.scaleLog() : type === "linear" ? d3.scaleLinear() : d3.scaleSqrt();
  return scale.domain(domain).range([MIN_FONT_SIZE, maxFont]).clamp(true);
}

export function cssVar(element, name) {
  return getComputedStyle(element).getPropertyValue(name).trim();
}

export function heatScale(element) {
  return d3
    .scaleLinear()
    .domain([0, 0.5, 1])
    .range([cssVar(element, "--heat-low"), cssVar(element, "--heat-mid"), cssVar(element, "--heat-high")])
    .interpolate(d3.interpolateLab)
    .clamp(true);
}

export function heatValue(share) {
  return share <= 0 ? 0 : Math.min(1, Math.sqrt(share / 0.25));
}

export function createWordCloud(container, { onSelect, onZoom, onLayout }) {
  const svg = d3
    .select(container)
    .append("svg")
    .attr("role", "img")
    .attr("aria-label", "Word cloud of slow domains");
  const backdrop = svg.append("rect").attr("class", "cloud-backdrop");
  const viewport = svg.append("g");
  const center = viewport.append("g");

  let width = 0;
  let height = 0;
  let placed = [];
  let layout = null;
  let selected = null;
  let query = "";
  let metric = "mean";

  const zoom = d3
    .zoom()
    .scaleExtent(ZOOM_EXTENT)
    .on("zoom", (event) => {
      viewport.attr("transform", event.transform);
      onZoom?.(event.transform.k);
    });

  svg.call(zoom);
  backdrop.on("click", () => onSelect?.(null));

  function measure() {
    const rect = container.getBoundingClientRect();
    width = Math.max(320, Math.floor(rect.width));
    height = Math.max(320, Math.floor(rect.height));
    svg.attr("viewBox", `0 0 ${width} ${height}`);
    backdrop.attr("width", width).attr("height", height);
    center.attr("transform", `translate(${width / 2},${height / 2})`);
    zoom.extent([
      [0, 0],
      [width, height],
    ]);
  }

  function applyState() {
    const q = query.toLowerCase();
    center
      .selectAll("text.word")
      .classed("is-selected", (d) => d.domain === selected)
      .classed("is-dim", (d) => q !== "" && !d.domain.toLowerCase().includes(q));
    center.selectAll("text.word.is-selected").raise();
  }

  function draw(words, requested) {
    placed = words;
    center
      .selectAll("text.word")
      .data(placed, (d) => d.domain)
      .join("text")
      .attr("class", "word")
      .attr("text-anchor", "middle")
      .attr("transform", (d) => `translate(${d.x},${d.y}) rotate(${d.rotate})`)
      .attr("fill", (d) => d.color)
      .style("font-family", CLOUD_FONT)
      .style("font-weight", 700)
      .style("font-size", (d) => `${d.size}px`)
      .text((d) => d.domain)
      .on("mouseenter", (event, d) => showTooltip(event, domainTooltip(d, metric)))
      .on("mousemove", moveTooltip)
      .on("mouseleave", hideTooltip)
      .on("click", (event, d) => {
        event.stopPropagation();
        onSelect?.(d.domain);
      });
    applyState();
    onLayout?.({ placed: placed.length, requested });
  }

  function render(entries, options) {
    layout?.stop();
    measure();
    metric = options.metric;
    svg.call(zoom.transform, d3.zoomIdentity);

    if (entries.length === 0) {
      draw([], 0);
      return;
    }

    const maxFont = Math.max(28, Math.min(MAX_FONT_SIZE, Math.min(width, height) / 5));
    const size = sizeScale(options.scaleType, d3.extent(entries, (d) => d.value), maxFont);
    const heat = heatScale(container);

    const random = seededRandom(LAYOUT_SEED);
    const words = entries.map((d) => ({
      ...d,
      text: d.domain,
      size: size(d.value),
      color: heat(heatValue(d.slowShare)),
    }));

    layout = d3.layout
      .cloud()
      .size([width, height])
      .words(words)
      .padding(3)
      .random(random)
      .rotate(() => (options.rotation === "mixed" && random() < 0.3 ? -90 : 0))
      .font(CLOUD_FONT)
      .fontWeight(700)
      .fontSize((d) => d.size)
      .timeInterval(12)
      .on("end", (result) => draw(result, entries.length));

    layout.start();
  }

  function setSelected(domain) {
    selected = domain;
    applyState();
  }

  function setQuery(value) {
    query = value;
    applyState();
  }

  function has(domain) {
    return placed.some((d) => d.domain === domain);
  }

  function focus(domain) {
    const word = placed.find((d) => d.domain === domain);
    if (!word) return false;
    const [minK, maxK] = ZOOM_EXTENT;
    const k = Math.min(maxK, Math.max(minK, Math.max(1.5, 56 / word.size)));
    const transform = d3.zoomIdentity
      .translate(width / 2, height / 2)
      .scale(k)
      .translate(-(width / 2 + word.x), -(height / 2 + word.y));
    svg.transition().duration(650).call(zoom.transform, transform);
    return true;
  }

  function zoomIn() {
    svg.transition().duration(250).call(zoom.scaleBy, ZOOM_STEP);
  }

  function zoomOut() {
    svg.transition().duration(250).call(zoom.scaleBy, 1 / ZOOM_STEP);
  }

  function resetZoom() {
    svg.transition().duration(400).call(zoom.transform, d3.zoomIdentity);
  }

  return { render, setSelected, setQuery, has, focus, zoomIn, zoomOut, resetZoom };
}
