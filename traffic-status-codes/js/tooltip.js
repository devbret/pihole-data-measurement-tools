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

export function swatch(color) {
  return `<i class="swatch" style="background:${color}"></i>`;
}
