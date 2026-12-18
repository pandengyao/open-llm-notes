// A token keeps its visual identity when a prefix changes the other pieces.
// Color is categorical, not a measurement or a substitute for a token ID.
export const tokenColor = (id: number) => `var(--c-obj-${[3, 4, 1, 2][id % 4]}-ink)`;

// Figure 5 uses two ASCII traces. A column is one input symbol, including
// the leading space. This is not a general grapheme or UTF-8 byte layout.
interface Step { tokens: { t: string }[]; pick: number | null; rank?: number | null }
export function mergeTrace(steps: Step[], samples: number[], owners: string[]) {
  const spans = (step: Step) => {
    let end = 0;
    return step.tokens.map(({ t }) => {
      const start = end;
      end += [...t].length;
      return { start, end, t };
    });
  };
  const final = spans(steps[steps.length - 1]);
  if (owners.length !== final.length) throw new Error('Each final token needs an identity');
  let previous = new Set<string>();
  return samples.map(index => {
    const before = steps[index - 1]; // rank and pick describe the NEXT operation of that state
    const pair = before?.pick != null ? before.tokens.slice(before.pick, before.pick + 2).map(t => t.t) : [];
    const current = new Set<string>();
    const items = spans(steps[index]).map(({ start, end, t }) => {
      const owner = final.findIndex(f => f.start <= start && end <= f.end);
      if (owner < 0) throw new Error(`Merge crosses a final token boundary: ${start}:${end}`);
      const span = `${start}:${end}`;
      current.add(span);
      return { t, width: end - start, owner: owners[owner], isNew: previous.size > 0 && !previous.has(span) };
    });
    previous = current;
    return { items, pair, rank: before?.rank, completed: steps[0].tokens.length - items.length };
  });
}

interface ChatRun {
  message: { role: string; content: string }[];
  prompt: string; ids: number[]; decoded: string[]; pieces: string[];
}
export type TokenRole = 'boundary' | 'role' | 'content' | 'newline' | 'thinking';

// This pinned single-turn trace has independently decodable pieces. Bind the
// body to the actual message span, not the ordinal of a rendered chip. The
// template's structural role and the vocabulary's special flag are independent.
export function chatTokens(run: ChatRun, added: Record<string, { special: boolean; content: string }>) {
  const { message, prompt, ids, decoded, pieces } = run;
  const body = message[0].content;
  const start = prompt.indexOf(body);
  if (message.length !== 1 || !body || start < 0 || start !== prompt.lastIndexOf(body) ||
      decoded.join('') !== prompt || ids.length !== decoded.length || ids.length !== pieces.length) {
    throw new Error('Expected an unambiguous single-turn Qwen3 trace');
  }
  let offset = 0;
  return ids.map((id, i) => {
    const text = decoded[i];
    const entry = added[id];
    if (entry && entry.content !== text) throw new Error(`Mismatched added token ${id}`);
    const inside = offset >= start && offset + text.length <= start + body.length;
    offset += text.length;
    let role: TokenRole;
    if (inside) role = 'content';
    else if (entry?.special) role = 'boundary';
    else if (entry && /^<\/?think>$/.test(entry.content)) role = 'thinking';
    else if (/^\n+$/.test(text)) role = 'newline';
    else if (text === message[0].role || text === 'assistant') role = 'role';
    else throw new Error(`Unclassified template token ${id}`);
    return { id, text, role, special: entry?.special ?? false };
  });
}
