// Shared MDX scanning helpers for the content checks and the widget catalogue.
//
// These are shallow scanners, not a parser: they remove code and comments, then read tags and
// their attributes. The shapes they must handle are the ones this repository writes; anything they
// cannot classify is reported to the caller instead of guessed.

/** Frontmatter closed by a line that is only `---`; `--- something` is not a delimiter. */
export const FRONTMATTER = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

/** Remove fenced code blocks. The closing fence has the same character and is at least as long. */
export function stripFences(text: string): string {
  const out: string[] = [];
  let open: string | null = null;
  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    if (open) {
      const isClose = trimmed.length >= open.length && trimmed[0] === open[0] && [...trimmed].every((c) => c === open![0]);
      if (isClose) open = null;
      continue;
    }
    const m = trimmed.match(/^(`{3,}|~{3,})/);
    if (m) { open = m[1]; continue; }
    out.push(line);
  }
  return out.join('\n');
}

/** Remove frontmatter, fenced code, MDX/HTML comments and, optionally, inline code. */
export function stripBlocks(source: string, { inline = false } = {}): string {
  let out = source.replace(FRONTMATTER, '');
  out = stripFences(out)
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/<!--[\s\S]*?-->/g, '');
  return inline ? out.replace(/`[^`\n]*`/g, '') : out;
}

export interface MdxAttribute {
  value: string | null;      // for a string literal
  expression: string | null; // for `{ … }`
  dynamic: boolean;          // true when the value is an expression that is not a string literal
}

/** Attributes of one tag, parsed so a name inside another attribute's value is not mistaken for one. */
export function attributesOf(tag: string, tagName: string): Map<string, MdxAttribute> {
  const attrs = new Map<string, MdxAttribute>();
  let i = 1 + tagName.length;
  while (i < tag.length) {
    while (i < tag.length && /\s/.test(tag[i])) i++;
    if (i >= tag.length || tag[i] === '>' || (tag[i] === '/' && tag[i + 1] === '>')) break;
    let name = '';
    while (i < tag.length && !/[\s=/>]/.test(tag[i])) name += tag[i++];
    while (i < tag.length && /\s/.test(tag[i])) i++;
    if (tag[i] !== '=') { if (name) attrs.set(name, { value: null, expression: null, dynamic: false }); continue; }
    i++;
    while (i < tag.length && /\s/.test(tag[i])) i++;
    const quoteChar = tag[i];
    if (quoteChar === '"' || quoteChar === "'") {
      let value = '';
      i++;
      while (i < tag.length && tag[i] !== quoteChar) value += tag[i++];
      i++;
      attrs.set(name, { value, expression: null, dynamic: false });
    } else if (tag[i] === '{') {
      let depth = 0;
      let quote: string | null = null;
      let expression = '';
      i++;
      while (i < tag.length) {
        const c = tag[i];
        if (quote) {
          if (c === quote) quote = null;
        } else if (c === '"' || c === "'" || c === '`') quote = c;
        else if (c === '{') depth++;
        else if (c === '}') {
          if (depth === 0) break;
          depth--;
        }
        expression += c;
        i++;
      }
      i++;
      const trimmed = expression.trim();
      const literal = trimmed.match(/^(["'])([\s\S]*)\1$/);
      attrs.set(name, literal
        ? { value: literal[2], expression: null, dynamic: false }
        : { value: null, expression: trimmed, dynamic: true });
    } else {
      let value = '';
      while (i < tag.length && !/[\s>]/.test(tag[i])) value += tag[i++];
      attrs.set(name, { value, expression: null, dynamic: false });
    }
  }
  return attrs;
}

/** Every `<Name …>` tag in the text, braces and quotes respected. */
export function tagsOf(text: string, name: string): string[] {
  const out: string[] = [];
  const re = new RegExp(`<${name}(?=[\\s/>])`, 'g');
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    let depth = 0;
    let quote: string | null = null;
    for (let j = m.index; j < text.length; j++) {
      const c = text[j];
      if (quote) { if (c === quote) quote = null; continue; }
      if (c === '"' || c === "'") quote = c;
      else if (c === '{') depth++;
      else if (c === '}') depth--;
      else if (c === '>' && depth === 0) {
        out.push(text.slice(m.index, j + 1));
        re.lastIndex = j + 1;
        break;
      }
    }
  }
  return out;
}
