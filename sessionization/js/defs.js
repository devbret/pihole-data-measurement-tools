export function appendDefs(svg) {
  svg.select("defs").remove();
  const defs = svg.insert("defs", ":first-child");

  const glow = defs.append("filter").attr("id", "glow");
  glow.append("feGaussianBlur").attr("stdDeviation", "3.2").attr("result", "coloredBlur");
  const feMerge = glow.append("feMerge");
  feMerge.append("feMergeNode").attr("in", "coloredBlur");
  feMerge.append("feMergeNode").attr("in", "SourceGraphic");

  [
    ["arrow", "rgba(125,211,252,0.75)"],
    ["arrow-hot", "rgba(253,224,71,0.95)"],
  ].forEach(([id, fill]) => {
    defs
      .append("marker")
      .attr("id", id)
      .attr("viewBox", "0 -5 10 10")
      .attr("refX", 10)
      .attr("refY", 0)
      .attr("markerUnits", "userSpaceOnUse")
      .attr("markerWidth", 7)
      .attr("markerHeight", 7)
      .attr("orient", "auto")
      .append("path")
      .attr("d", "M0,-4L10,0L0,4Z")
      .attr("fill", fill);
  });
}
