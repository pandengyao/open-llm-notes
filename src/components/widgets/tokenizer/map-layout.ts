interface Range { start: number; end: number }

// Preserve byte boundaries across both lanes. Allocate enough space to each
// label locally so that one single-byte token cannot stretch the entire map.
export function mapLayout(units: (Range & { text: string })[], tokens: (Range & { text: string })[], available = 0) {
  const extent = tokens.at(-1)?.end ?? 0;
  const widths = Array<number>(extent).fill(8);
  for (const token of tokens) {
    const length = token.end - token.start;
    const labelWidth = Math.min(260, 16 + Array.from(token.text).length * 18);
    const width = Math.max(60, labelWidth, 8 * length) / length;
    widths.fill(width, token.start, token.end);
  }
  for (const unit of units) {
    const size = widths.slice(unit.start, unit.end).reduce((a,b) => a+b, 0);
    const characterWidth = /^[\x20-\x7e]$/.test(unit.text) ? 20 : 27;
    const extra = Math.max(0, characterWidth-size) / (unit.end-unit.start);
    for (let i=unit.start; i<unit.end; i++) widths[i] += extra;
  }
  const minimum = widths.reduce((sum, width) => sum + width, 0);
  // Prefer a uniform byte scale whenever space permits. Pin only the columns
  // whose labels would become illegible and divide the remaining space equally.
  const budget = available || 300;
  if (budget > minimum && widths.length) {
    let remaining = budget;
    let count = widths.length;
    for (const width of [...widths].sort((a, b) => b - a)) {
      if (width <= remaining / count) break;
      remaining -= width;
      count--;
    }
    const floor = remaining / count;
    for (let i = 0; i < widths.length; i++) widths[i] = Math.max(widths[i], floor);
  }
  const edges = [0];
  for (const width of widths) edges.push(edges.at(-1)! + width);
  const total = edges.at(-1)!;
  const middle = (span: Range) => (edges[span.start] + edges[span.end]) * 50 / total;
  const links = units.flatMap(unit => tokens.flatMap((t,index) => {
    if (unit.start >= t.end || unit.end <= t.start) return [];
    const a = middle(unit), b = middle(t);
    return [{ index, d: `M${a} 0 C${a} 13 ${b} 13 ${b} 26` }];
  }));
  return { minimum, columns: widths.map(w => `minmax(0,${w}fr)`).join(' '), links };
}
