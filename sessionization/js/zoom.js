import { ZOOM_SCALE_EXTENT } from "./config.js";

export function createZoom(svg, gZoom) {
  const zoom = d3
    .zoom()
    .scaleExtent(ZOOM_SCALE_EXTENT)
    .on("zoom", (event) => gZoom.attr("transform", event.transform));
  svg.call(zoom);
  return zoom;
}

export function resetView(svg, zoom) {
  svg.transition().duration(350).call(zoom.transform, d3.zoomIdentity);
}

export function centerOnNode(svg, zoom, node, width, height) {
  const t = d3.zoomTransform(svg.node());
  const scale = t.k;
  const x = node.x,
    y = node.y;
  const translate = d3.zoomIdentity
    .translate(width / 2 - x * scale, height / 2 - y * scale)
    .scale(scale);
  svg.transition().duration(350).call(zoom.transform, translate);
}
