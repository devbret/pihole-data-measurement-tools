export function createTooltip(el) {
  function show(html, point) {
    el.innerHTML = html;
    el.classList.add("is-visible");
    const pad = 14;
    const { width, height } = el.getBoundingClientRect();
    let x = point.x + pad;
    let y = point.y + pad;
    if (x + width > window.innerWidth - 8) x = point.x - width - pad;
    if (y + height > window.innerHeight - 8) y = point.y - height - pad;
    el.style.transform = `translate(${Math.max(8, x)}px, ${Math.max(8, y)}px)`;
  }

  function hide() {
    el.classList.remove("is-visible");
  }

  return { show, hide };
}

export function factList(rows) {
  return `<dl class="tt-facts">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>`;
}

export function swatchRow(color, label, value) {
  return [`<span class="swatch" style="background:${color}"></span>${label}`, value];
}
