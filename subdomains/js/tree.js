import { CHILD_PAGE, DEPTH_GAP, DURATION, LINK_WIDTH, MAX_LABEL_CHARS, NODE_RADIUS, ROW_HEIGHT, SIZE_METRICS, ZOOM_EXTENT } from "./config.js";
import { diagonal } from "./diagonal.js";
import { formatCount, formatDuration, formatShare, plural, truncate, escapeHtml } from "./format.js";
import { hideTooltip, moveTooltip, rows, showTooltip } from "./tooltip.js";

const CHAR_WIDTH = 7.4;

export function createTreeView(container, model, { onSelect }) {
  const { root } = model;
  const svg = d3.select(container).append("svg").attr("role", "img").attr("aria-label", "Subdomain tree");
  const backdrop = svg.append("rect").attr("class", "tree-backdrop");
  const viewport = svg.append("g");
  const linkLayer = viewport.append("g").attr("class", "links");
  const nodeLayer = viewport.append("g").attr("class", "nodes");
  const layout = d3.tree().nodeSize([ROW_HEIGHT, 1]).separation((a, b) => (a.parent === b.parent ? 1 : 1.3));

  let color = null;
  let sizeKey = "n";
  let selectedId = root.id;
  let matches = null;
  let visible = [];
  let radius = () => NODE_RADIUS[0];
  let linkWidth = () => LINK_WIDTH[0];

  const zoom = d3
    .zoom()
    .scaleExtent(ZOOM_EXTENT)
    .on("zoom", (event) => viewport.attr("transform", event.transform));
  svg.call(zoom).on("dblclick.zoom", null);

  root.x0 = 0;
  root.y0 = 0;

  function moreNode(parent) {
    if (!parent.more) {
      const node = d3.hierarchy({ name: "", fqdn: `${parent.id}#more` });
      node.id = node.data.fqdn;
      node.isMore = true;
      node.parent = parent;
      parent.more = node;
    }
    parent.more.depth = parent.depth + 1;
    parent.more.hidden = parent.allChildren.length - parent.shown;
    parent.more.children = null;
    return parent.more;
  }

  function applyDisplay(node) {
    if (node.isMore) return;
    if (node.expanded && node.allChildren) {
      if (!node.shown) node.shown = Math.min(CHILD_PAGE, node.allChildren.length);
      const kids = node.allChildren.slice(0, node.shown);
      if (node.shown < node.allChildren.length) kids.push(moreNode(node));
      node.children = kids;
      kids.forEach(applyDisplay);
    } else {
      node.children = null;
    }
  }

  function labelFor(node) {
    if (node.isMore) return { name: `+ ${formatCount(node.hidden)} more`, count: "" };
    return { name: truncate(node.name, MAX_LABEL_CHARS), count: formatCount(node.n) };
  }

  function hiddenCount(node) {
    return !node.isMore && node.allChildren && !node.expanded ? node.allChildren.length : 0;
  }

  function labelWidth(node) {
    const { name, count } = labelFor(node);
    const badge = hiddenCount(node) ? String(hiddenCount(node)).length + 3 : 0;
    return (name.length + count.length + badge + 2) * CHAR_WIDTH + 18;
  }

  function computeScales() {
    const sizeMetric = SIZE_METRICS[sizeKey];
    const all = model.nodes;
    const maxSize = d3.max(all, sizeMetric.value) || 1;
    const r = d3.scaleSqrt().domain([0, maxSize]).range(NODE_RADIUS);
    radius = (d) => (d.isMore ? 4 : sizeKey === "uniform" ? 7 : r(sizeMetric.value(d)));
    const w = d3.scaleSqrt().domain([0, model.total]).range(LINK_WIDTH);
    linkWidth = (d) => (d.isMore ? 1 : w(d.n));
  }

  function computeLayout() {
    applyDisplay(root);
    layout(root);
    visible = root.descendants();
    const widths = [];
    visible.forEach((d) => {
      widths[d.depth] = Math.max(widths[d.depth] || 0, labelWidth(d) + radius(d));
    });
    const offsets = [0];
    for (let i = 1; i < widths.length; i += 1) offsets[i] = offsets[i - 1] + widths[i - 1] + DEPTH_GAP;
    visible.forEach((d) => {
      d.y = offsets[d.depth];
    });
  }

  function pathIds() {
    const node = model.byId.get(selectedId);
    return new Set(node ? node.ancestors().map((d) => d.id) : []);
  }

  function litIds() {
    if (!matches) return null;
    const lit = new Set();
    matches.forEach((id) => {
      const node = model.byId.get(id);
      if (node) node.ancestors().forEach((a) => lit.add(a.id));
    });
    return lit;
  }

  function tooltipFor(d) {
    if (d.isMore) return `<strong>${formatCount(d.hidden)} smaller subdomains</strong><p>Click to show the next ${Math.min(CHILD_PAGE, d.hidden)}.</p>`;
    const pairs = [
      ["Queries", formatCount(d.n)],
      ["Share of domain", formatShare(d.share)],
      ["Queried directly", d.own ? formatCount(d.own) : "never"],
      ["Hostnames beneath", formatCount(d.hosts)],
      ["Blocked", formatShare(d.blockedShare)],
      ["Cached", formatShare(d.cachedShare)],
      ["Clients", formatCount(d.clients)],
      ["Upstream median", formatDuration(d.median)],
      ["Active days", formatCount(d.activeDays)],
    ];
    const hint = d.allChildren ? `<p>${d.expanded ? "Click to collapse" : `Click to expand ${plural(d.allChildren.length, "subdomain")}`}</p>` : "";
    return rows(escapeHtml(d.id), pairs) + hint;
  }

  function update(source = root) {
    computeLayout();
    const path = pathIds();
    const lit = litIds();
    const t = svg.transition("layout").duration(DURATION);
    const origin = { x: source.x0 ?? source.x, y: source.y0 ?? source.y };
    const target = { x: source.x, y: source.y };

    const links = visible.slice(1);
    linkLayer
      .selectAll("path.link")
      .data(links, (d) => d.id)
      .join(
        (enter) => enter.append("path").attr("class", "link").attr("d", () => diagonal(origin, origin)),
        (u) => u,
        (exit) => exit.transition(t).attr("d", () => diagonal(target, target)).remove()
      )
      .classed("is-path", (d) => path.has(d.id))
      .classed("is-more", (d) => d.isMore)
      .classed("is-dim", (d) => lit && !lit.has(d.id))
      .attr("stroke-width", linkWidth)
      .transition(t)
      .attr("d", (d) => diagonal(d, d.parent));

    const node = nodeLayer
      .selectAll("g.node")
      .data(visible, (d) => d.id)
      .join(
        (enter) => {
          const g = enter
            .append("g")
            .attr("class", "node")
            .attr("transform", `translate(${origin.y},${origin.x})`)
            .attr("tabindex", 0)
            .on("click", (event, d) => handleClick(d))
            .on("keydown", (event, d) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                handleClick(d);
              }
            })
            .on("mouseenter", (event, d) => showTooltip(event, tooltipFor(d)))
            .on("mousemove", moveTooltip)
            .on("mouseleave", hideTooltip);
          g.append("circle").attr("class", "hit");
          g.append("circle").attr("class", "dot").attr("r", 1e-6);
          const text = g.append("text").attr("dy", "0.35em");
          text.append("tspan").attr("class", "label-name");
          text.append("tspan").attr("class", "label-count").attr("dx", 7);
          text.append("tspan").attr("class", "label-badge").attr("dx", 6);
          return g;
        },
        (u) => u,
        (exit) => {
          exit.transition(t).attr("transform", `translate(${target.y},${target.x})`).style("opacity", 0).remove();
          return exit;
        }
      );

    node
      .classed("is-more", (d) => d.isMore)
      .classed("is-ghost", (d) => !d.isMore && !d.own)
      .classed("is-selected", (d) => d.id === selectedId)
      .classed("is-path", (d) => path.has(d.id))
      .classed("is-match", (d) => matches && matches.has(d.id))
      .classed("is-dim", (d) => lit && !lit.has(d.id))
      .classed("is-collapsed", (d) => hiddenCount(d) > 0)
      .attr("aria-label", (d) => (d.isMore ? `${d.hidden} more subdomains` : `${d.id}, ${formatCount(d.n)} queries`));

    node.select("circle.hit").attr("r", (d) => Math.max(radius(d) + 6, 12));
    node
      .select("circle.dot")
      .style("fill", (d) => (d.isMore ? null : color.fill(d)))
      .transition(t)
      .attr("r", radius);

    node.select("text").attr("x", (d) => radius(d) + 6);
    node.select(".label-name").text((d) => labelFor(d).name);
    node.select(".label-count").text((d) => labelFor(d).count);
    node.select(".label-badge").text((d) => (hiddenCount(d) ? `+${hiddenCount(d)}` : ""));

    node
      .transition(t)
      .style("opacity", 1)
      .attr("transform", (d) => `translate(${d.y},${d.x})`);

    visible.forEach((d) => {
      d.x0 = d.x;
      d.y0 = d.y;
    });
  }

  function handleClick(d) {
    if (d.isMore) {
      d.parent.shown = Math.min(d.parent.allChildren.length, d.parent.shown + CHILD_PAGE);
      update(d.parent);
      return;
    }
    if (d.allChildren) d.expanded = !d.expanded;
    selectedId = d.id;
    update(d);
    onSelect(d);
  }

  function size() {
    const { width, height } = container.getBoundingClientRect();
    svg.attr("width", width).attr("height", height);
    backdrop.attr("width", width).attr("height", height);
    return { width, height };
  }

  function fit(animate = true) {
    const { width, height } = size();
    if (!visible.length || !width) return;
    const xs = visible.map((d) => d.x);
    const minX = d3.min(xs) - ROW_HEIGHT;
    const maxX = d3.max(xs) + ROW_HEIGHT;
    const maxY = d3.max(visible, (d) => d.y + labelWidth(d) + radius(d));
    const contentW = maxY + 40;
    const contentH = maxX - minX;
    const k = Math.max(ZOOM_EXTENT[0], Math.min(1, width / contentW, height / contentH));
    const tx = 24;
    const ty = contentH * k < height ? (height - contentH * k) / 2 - minX * k : 16 - minX * k;
    const transform = d3.zoomIdentity.translate(tx, ty).scale(k);
    (animate ? svg.transition().duration(DURATION) : svg).call(zoom.transform, transform);
  }

  function centerOn(node) {
    const { width, height } = size();
    const current = d3.zoomTransform(svg.node());
    const k = Math.max(current.k, 0.7);
    const transform = d3.zoomIdentity.translate(width * 0.35 - node.y * k, height / 2 - node.x * k).scale(k);
    svg.transition().duration(DURATION).call(zoom.transform, transform);
  }

  function ensureVisible(node) {
    node.ancestors().slice(1).forEach((a) => {
      a.expanded = true;
    });
    let child = node;
    while (child.parent) {
      const parent = child.parent;
      const index = parent.allChildren.indexOf(child);
      if (index >= parent.shown) parent.shown = Math.ceil((index + 1) / CHILD_PAGE) * CHILD_PAGE;
      child = parent;
    }
  }

  return {
    setColor(next) {
      color = next;
    },
    setSize(key) {
      sizeKey = key;
      computeScales();
    },
    setMatches(next) {
      matches = next;
      if (matches) {
        [...matches].slice(0, 120).forEach((id) => ensureVisible(model.byId.get(id)));
      }
    },
    render(source) {
      size();
      update(source);
    },
    select(id, { center = true } = {}) {
      const node = model.byId.get(id);
      if (!node) return;
      selectedId = id;
      ensureVisible(node);
      update(node.parent || node);
      if (center) setTimeout(() => centerOn(node), 0);
    },
    expandLevel() {
      const collapsedDepth = d3.min(visible.filter((d) => hiddenCount(d) > 0), (d) => d.depth);
      if (collapsedDepth == null) return;
      visible.forEach((d) => {
        if (d.depth === collapsedDepth && d.allChildren) d.expanded = true;
      });
      update(root);
      setTimeout(() => fit(), DURATION);
    },
    expandAll() {
      model.nodes.forEach((d) => {
        if (d.allChildren) d.expanded = true;
      });
      update(root);
      setTimeout(() => fit(), DURATION);
    },
    collapseAll() {
      model.nodes.forEach((d) => {
        d.expanded = false;
      });
      root.expanded = true;
      update(root);
      setTimeout(() => fit(), DURATION);
    },
    fit,
    resize() {
      size();
    },
  };
}
