import { esc } from "./format.js";

export function renderColumns(
  el,
  data,
  {
    height = 72,
    color = "#7dd3fc",
    accent = "#a78bfa",
    highlight = null,
    tickEvery = 1,
    tickFormat = (d) => d.label,
    titleFormat = (d) => `${d.label}: ${d.value.toLocaleString()}`,
  } = {}
) {
  el.innerHTML = "";
  const maxVal = d3.max(data, (d) => d.value) || 0;
  if (!data.length || !maxVal) {
    el.innerHTML = `<div class="empty">No data for this scope.</div>`;
    return;
  }

  const w = Math.max(160, el.clientWidth || 300);
  const h = height;
  const m = { t: 12, r: 2, b: 15, l: 2 };

  const svg = d3
    .select(el)
    .append("svg")
    .attr("class", "mini-chart")
    .attr("viewBox", [0, 0, w, h])
    .style("height", `${h}px`);

  const indexed = data.map((d, i) => ({ ...d, i }));

  const x = d3
    .scaleBand()
    .domain(indexed.map((d) => d.i))
    .range([m.l, w - m.r])
    .padding(data.length > 40 ? 0.12 : 0.22);

  const y = d3.scaleLinear().domain([0, maxVal]).range([h - m.b, m.t]);

  svg
    .append("g")
    .selectAll("rect")
    .data(indexed)
    .join("rect")
    .attr("x", (d) => x(d.i))
    .attr("width", x.bandwidth())
    .attr("y", (d) => y(d.value))
    .attr("height", (d) => Math.max(d.value ? 1 : 0, y(0) - y(d.value)))
    .attr("rx", Math.min(2, x.bandwidth() / 2))
    .style("fill", (d) => (highlight && highlight(d) ? accent : color))
    .style("opacity", (d) => (d.value ? 0.9 : 0.25))
    .append("title")
    .text(titleFormat);

  svg
    .append("line")
    .attr("x1", m.l)
    .attr("x2", w - m.r)
    .attr("y1", y(0) + 0.5)
    .attr("y2", y(0) + 0.5)
    .style("stroke", "rgba(159,176,192,0.25)");

  const peak = indexed.reduce((a, b) => (b.value > a.value ? b : a));
  svg
    .append("text")
    .attr("class", "peak")
    .attr("x", Math.min(Math.max(x(peak.i) + x.bandwidth() / 2, 14), w - 14))
    .attr("y", y(peak.value) - 3)
    .attr("text-anchor", "middle")
    .text(peak.value.toLocaleString());

  svg
    .append("g")
    .selectAll("text")
    .data(indexed.filter((d) => d.i % tickEvery === 0))
    .join("text")
    .attr("class", "tick")
    .attr("x", (d) => x(d.i) + x.bandwidth() / 2)
    .attr("y", h - 3)
    .attr("text-anchor", (d) => (d.i === 0 ? "start" : d.i >= data.length - tickEvery ? "end" : "middle"))
    .text(tickFormat);
}

export function renderBarList(
  el,
  items,
  { emptyText = "Nothing to show.", onClick = null, color = null, max = null, activeKey = null } = {}
) {
  if (!items.length) {
    el.innerHTML = `<div class="empty">${esc(emptyText)}</div>`;
    return;
  }
  const top = max ?? d3.max(items, (d) => d.value) ?? 1;
  el.innerHTML = items
    .map((d) => {
      const pct = Math.max(2, (d.value / (top || 1)) * 100);
      const cls = [
        "bar-row",
        onClick ? "clickable" : "",
        d.dim ? "dim" : "",
        activeKey != null && d.key === activeKey ? "active" : "",
      ].join(" ");
      const fill = d.color || color;
      return `
        <div class="${cls}" data-key="${esc(d.key)}" title="${esc(d.title ?? d.label)}">
          <div class="bar-label ${d.mono === false ? "" : "mono"}">${d.html ?? esc(d.label)}</div>
          <div class="bar-val">${esc(d.display ?? d.value.toLocaleString())}${
        d.sub ? ` <span class="sub">${esc(d.sub)}</span>` : ""
      }</div>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%;${
        fill ? `background:${fill}` : ""
      }"></div></div>
        </div>`;
    })
    .join("");

  if (onClick) {
    el.querySelectorAll(".bar-row").forEach((row) => {
      row.addEventListener("click", () => onClick(row.dataset.key));
    });
  }
}

export function renderKpis(el, items) {
  el.innerHTML = items
    .map(
      (k) => `
      <div class="item ${k.wide ? "wide" : ""}" title="${esc(k.title ?? "")}">
        <div class="val ${k.mono ? "mono" : ""}">${esc(k.value)}</div>
        <div class="lab">${esc(k.label)}</div>
        ${k.sub ? `<div class="sub">${esc(k.sub)}</div>` : ""}
      </div>`
    )
    .join("");
}
