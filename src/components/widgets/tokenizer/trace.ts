export type Rule = [string, string, number];
export interface Sample { text: string; segments: string[]; expected: number[]; specials?: Record<number, number> }
export interface Piece {
  hex: string; id: number; start: number; end: number; segment: number;
  depth: number; born: number; parents?: [Piece, Piece];
}

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
export function hexBytes(text: string) {
  return Array.from(encoder.encode(text), byte => byte.toString(16).padStart(2, '0')).join('');
}

export function label(hex: string) {
  const bytes = hex.match(/../g)!;
  try { return decoder.decode(Uint8Array.from(bytes, (b) => parseInt(b, 16))).replaceAll(' ', '␣').replaceAll('\t', '⇥').replaceAll('\n', '↵').replaceAll('\r', '␍'); }
  catch { return bytes.join(' ').toUpperCase(); }
}

// A frame enables one more learned rule. Its non-overlapping occurrences
// merge left-to-right, only inside their original pre-tokenizer segment.
export function buildTrace(sample: Sample, rules: Rule[], ids: Record<string, number>) {
  const nodes: Piece[] = [];
  const frames: { pieces: Piece[]; rank: number; joined: Piece[] }[] = [];
  let offset = 0;
  for (const [segment, text] of sample.segments.entries()) {
    const special = sample.specials?.[segment];
    const hex = hexBytes(text);
    const symbols = special === undefined ? hex.match(/../g) ?? [] : [hex];
    for (const item of symbols) {
      const start = offset;
      offset += item.length / 2;
      nodes.push({ hex: item, id: special ?? ids[item], start, end: offset, segment, depth: 0, born: 0 });
    }
  }
  let pieces = nodes.slice();
  frames.push({ pieces, rank: -1, joined: [] });
  for (const [left, right, rank] of rules) {
    const next: Piece[] = [], joined: Piece[] = [];
    for (let i = 0; i < pieces.length; i++) {
      const a = pieces[i], b = pieces[i + 1];
      if (a.hex === left && b?.hex === right && a.segment === b.segment) {
        const hex = left + right;
        const node: Piece = { hex, id: ids[hex], start: a.start, end: b.end, segment: a.segment,
          depth: 1 + Math.max(a.depth, b.depth), born: frames.length, parents: [a, b] };
        joined.push(node);
        next.push(node);
        i++;
      } else next.push(a);
    }
    if (joined.length) {
      nodes.push(...joined);
      pieces = next;
      frames.push({ pieces, rank, joined });
    }
  }
  return { nodes, frames };
}
