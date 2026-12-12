export function sparkBars(values, color, { width = 96, height = 22 } = {}) {
  const max = d3.max(values) || 1;
  const step = width / values.length;
  const bars = values
    .map((v, i) => {
      const h = v ? Math.max(1, (v / max) * height) : 0;
      return `<rect x="${(i * step).toFixed(2)}" y="${(height - h).toFixed(2)}" width="${Math.max(1, step - 1).toFixed(2)}" height="${h.toFixed(2)}"/>`;
    })
    .join("");
  return `<svg class="spark" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" fill="${color}" aria-hidden="true">${bars}</svg>`;
}
