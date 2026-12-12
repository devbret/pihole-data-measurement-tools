export function diagonal(s, d) {
  const mid = (s.y + d.y) / 2;
  return `M ${s.y} ${s.x} C ${mid} ${s.x}, ${mid} ${d.x}, ${d.y} ${d.x}`;
}
