/** Téglalapok elhelyezése egy négyzetes képen, soronként. A méret méterben, az eredmény képpontban. */
export function packCharts(
  sizes: readonly (readonly [number, number])[], size: number, padding: number,
): { scale: number; charts: { x: number; y: number }[] } {
  const order = sizes.map((_, i) => i).sort((a, b) => sizes[b]![1] - sizes[a]![1] || sizes[b]![0] - sizes[a]![0]);
  const area = sizes.reduce((sum, [w, h]) => sum + w * h, 0);
  for (let scale = size / Math.sqrt(area); scale > 1; scale *= 0.98) {
    const charts: { x: number; y: number }[] = new Array(sizes.length);
    let x = padding, y = padding, row = 0, fits = true;
    for (const i of order) {
      const w = sizes[i]![0] * scale, h = sizes[i]![1] * scale;
      if (x + w + padding > size) { x = padding; y += row + padding; row = 0; }
      if (x + w + padding > size || y + h + padding > size) { fits = false; break; }
      charts[i] = { x, y };
      x += w + padding;
      row = Math.max(row, h);
    }
    if (fits) return { scale, charts };
  }
  throw new Error('A felületek nem férnek a fénytérképre.');
}
