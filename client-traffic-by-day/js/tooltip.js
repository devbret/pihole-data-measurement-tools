const tooltip = document.getElementById("tooltip");
const OFFSET = 14;

export function showTooltip(event, html) {
  tooltip.innerHTML = html;
  tooltip.classList.add("is-visible");
  moveTooltip(event);
}

export function moveTooltip(event) {
  const { innerWidth, innerHeight } = window;
  const rect = tooltip.getBoundingClientRect();
  let left = event.clientX + OFFSET;
  let top = event.clientY + OFFSET;
  if (left + rect.width > innerWidth - 8) left = event.clientX - rect.width - OFFSET;
  if (top + rect.height > innerHeight - 8) top = event.clientY - rect.height - OFFSET;
  tooltip.style.left = `${Math.max(8, left)}px`;
  tooltip.style.top = `${Math.max(8, top)}px`;
}

export function hideTooltip() {
  tooltip.classList.remove("is-visible");
}

export function rows(title, pairs) {
  const body = pairs.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("");
  return `<strong>${title}</strong><dl>${body}</dl>`;
}

export function seriesRows(title, items, footer = []) {
  const body = items
    .map(
      (d) =>
        `<dt class="${d.active ? "is-active" : ""}"><span class="swatch" style="background:${d.color}"></span>${d.label}</dt><dd class="${d.active ? "is-active" : ""}">${d.value}</dd>`
    )
    .join("");
  const foot = footer.map(([k, v]) => `<dt class="is-total">${k}</dt><dd class="is-total">${v}</dd>`).join("");
  return `<strong>${title}</strong><dl>${body}${foot}</dl>`;
}

export function bindTips(root) {
  root.addEventListener("mouseover", (event) => {
    const target = event.target.closest("[data-tip]");
    if (target && root.contains(target)) showTooltip(event, target.dataset.tip);
  });
  root.addEventListener("mousemove", (event) => {
    if (event.target.closest("[data-tip]")) moveTooltip(event);
  });
  root.addEventListener("mouseout", (event) => {
    const from = event.target.closest("[data-tip]");
    const to = event.relatedTarget?.closest?.("[data-tip]");
    if (from && from !== to) hideTooltip();
  });
}
