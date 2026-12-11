// Catalogue helpers for /widgets/: turn a component's source into props and a copyable example,
// and find which articles use it.
//
// No file-system access here on purpose: the page supplies the sources through import.meta.glob,
// which keeps this module free of Node types and testable on its own. The source scanning reads
// the shapes the repository actually uses; where it cannot read a declaration it reports `null`
// (unknown) instead of guessing, because a guessed example that omits a required prop is invalid.

import { parse as parseYaml } from 'yaml';
import { FRONTMATTER, attributesOf, stripBlocks, tagsOf } from './mdx-tags.ts';

export interface WidgetProp {
  name: string;
  type: string;
  optional: boolean;
  doc: string;
}

export interface WidgetSite {
  page: string;    // article id, e.g. "gqa"
  title: string;   // article title
  section: string; // nearest "## " heading above the usage
}

export interface WidgetSource {
  name: string;       // component name, e.g. "GqaHeads"
  file: string;       // path relative to the repo root
  modulePath: string; // import path as written in an article
  source: string;
}

export interface Widget extends WidgetSource {
  /** null when the component declares a Props type the scanner could not read. */
  props: WidgetProp[] | null;
  description: string;
  sites: WidgetSite[];
  /** A valid, copyable example; null when the component needs props and no article shows how. */
  snippet: string | null;
  /** Shown instead of a snippet when none can be produced. */
  snippetNote: string;
}

/** Field boundaries: `;`, or a newline followed by a new `name?:` (TypeScript allows no semicolons). */
function splitFields(body: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let start = 0;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (quote) { if (c === quote) quote = null; continue; }
    if (c === '"' || c === "'" || c === '`') quote = c;
    else if (c === '{' || c === '(' || c === '[') depth++;
    else if (c === '}' || c === ')' || c === ']') depth--;
    else if (c === ';' && depth === 0) { out.push(body.slice(start, i)); start = i + 1; }
    else if (c === '\n' && depth === 0 && body.slice(start, i).trim()) {
      if (/^\s*[A-Za-z_$][\w$]*\s*\??\s*:/.test(body.slice(i + 1))) { out.push(body.slice(start, i)); start = i + 1; }
    }
  }
  out.push(body.slice(start));
  return out;
}

/** The fields of the component's `Props` type, with the `//` comment that follows each one.
 *  Handles `interface Props { … }`, `export interface`, `type Props = { … }`, all fields on one
 *  line, and fields without semicolons. Returns null when a Props type exists but cannot be read. */
export function parseProps(source: string): WidgetProp[] | null {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '');
  const declaration = code.match(/(?:export\s+)?(?:interface\s+Props\b[^{]*|type\s+Props\s*=\s*)\{/);
  if (!declaration) return /(?:interface\s+Props\b|type\s+Props\s*=)/.test(code) ? null : [];
  // Inherited or intersected props live elsewhere: the list below would be incomplete.
  if (/\bextends\b/.test(declaration[0])) return null;

  const open = (declaration.index ?? 0) + declaration[0].lastIndexOf('{');
  let depth = 0;
  let quote: string | null = null;
  let close = -1;
  for (let i = open; i < code.length; i++) {
    const c = code[i];
    if (quote) { if (c === quote) quote = null; continue; }
    if (c === '"' || c === "'" || c === '`') quote = c;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) { close = i; break; }
  }
  if (close === -1) return null;
  if (/^\s*&/.test(code.slice(close + 1, close + 40))) return null;

  const props: WidgetProp[] = [];
  for (const segment of splitFields(code.slice(open + 1, close))) {
    let text = segment;
    // A line comment after the previous boundary belongs to the previous field.
    const leading = text.match(/^\s*\/\/\s*(.*)(?:\n|$)/);
    if (leading) {
      const previous = props.at(-1);
      if (previous && !previous.doc) previous.doc = leading[1].trim();
      text = text.slice(leading[0].length);
    }
    if (!text.trim()) continue;
    const trailing = text.match(/\/\/\s*(.*)$/);
    const field = text.slice(0, trailing ? text.lastIndexOf('//') : text.length)
      .match(/^\s*(?:readonly\s+)?(\w+)(\?)?\s*:\s*([\s\S]+?)\s*$/);
    if (!field) return null;
    props.push({
      name: field[1],
      optional: Boolean(field[2]),
      type: field[3].replace(/\s+/g, ' ').trim(),
      doc: trailing ? trailing[1].trim() : '',
    });
  }
  return props;
}

/** The leading `//` comment block, skipping imports and directives; at most three lines. */
export function leadingComment(source: string): string {
  const out: string[] = [];
  for (const line of source.split('\n')) {
    const s = line.trim();
    if (!s.startsWith('//')) {
      if (out.length) break;
      continue;
    }
    if (/^\/\/ (import|export|@|eslint|ts-|prettier|cc)/.test(s)) continue;
    out.push(s.replace(/^\/\/\s?/, ''));
    if (out.length >= 3) break;
  }
  return out.join(' ').trim();
}

/** The local name an article binds the widget to, or null when it does not import it. */
function importName(source: string, modulePath: string): string | null {
  const text = stripBlocks(source);
  const file = modulePath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const named = new RegExp(`^[ \\t]*import\\s*\\{\\s*default\\s+as\\s+([A-Za-z_$][\\w$]*)\\s*\\}\\s*from\\s*['"]${file}['"]`, 'm');
  const direct = new RegExp(`^[ \\t]*import\\s+([A-Za-z_$][\\w$]*)\\s*(?:,\\s*\\{[^}]*\\})?\\s+from\\s*['"]${file}['"]`, 'm');
  return text.match(named)?.[1] ?? text.match(direct)?.[1] ?? null;
}

/** True when every non-directive attribute is a literal or an expression without bindings. */
function selfContained(tag: string, name: string): boolean {
  for (const [attr, value] of attributesOf(tag, name)) {
    if (attr.startsWith('client:') || !value.dynamic) continue;
    const code = (value.expression ?? '').replace(/(["'])(?:\\.|(?!\1).)*\1/g, '');
    if (/[A-Za-z_$]/.test(code)) return false;
  }
  return true;
}

/** The first `<Name …>` in an article, when it can stand alone. */
function firstUsage(text: string, name: string): string | null {
  for (const tag of tagsOf(text, name)) {
    // A paired element carries children that cannot be copied faithfully; fall back instead.
    if (!tag.trimEnd().endsWith('/>')) return null;
    if (!selfContained(tag, name)) return null;
    return tag.trim();
  }
  return null;
}

function articleTitle(source: string, id: string): string {
  try {
    const block = source.match(FRONTMATTER);
    return block ? String(parseYaml(block[1]).title ?? id) : id;
  } catch {
    return id;
  }
}

/** Articles whose source imports and uses the widget, each with the heading the usage sits under. */
export function findSites(widget: Pick<WidgetSource, 'name' | 'modulePath'>, articles: { id: string; source: string }[]): WidgetSite[] {
  const out: WidgetSite[] = [];
  for (const { id, source } of articles) {
    // The import may bind a different local name; usage is detected through that name.
    const local = importName(source, widget.modulePath);
    if (!local) continue;
    const usage = new RegExp(`<${local}(?=[\\s/>])`);

    let section = '';
    const sections = new Set<string>();
    for (const line of stripBlocks(source, { inline: true }).split('\n')) {
      const h = line.match(/^##\s+(.+)$/);
      if (h) section = h[1].trim();
      else if (usage.test(line)) sections.add(section);
    }
    const title = articleTitle(source, id);
    for (const s of sections) out.push({ page: id, title, section: s });
  }
  return out;
}

/** Assemble the catalogue: props, description, usage sites and a copyable example per widget. */
export function buildWidgets(widgets: WidgetSource[], articles: { id: string; source: string }[]): Widget[] {
  return widgets
    .map((w) => {
      const props = parseProps(w.source);
      const required = (props ?? []).filter((p) => !p.optional).map((p) => p.name);
      const sites = findSites(w, articles);

      // The example is the real usage from an article when there is one: it is valid, and it shows
      // the props the page actually passes. Otherwise only a component whose props are known and
      // optional can be used from a bare tag.
      let snippet: string | null = null;
      let snippetNote = '';
      const site = sites.length ? articles.find((a) => a.id === sites[0].page) : undefined;
      const local = site ? importName(site.source, w.modulePath) : null;
      const usage = site && local ? firstUsage(stripBlocks(site.source, { inline: true }), local) : null;
      if (usage) snippet = `import ${local} from '${w.modulePath}';\n\n${usage}`;
      else if (props && required.length === 0) {
        snippet = `import ${w.name} from '${w.modulePath}';\n\n<${w.name} client:visible={{ rootMargin: "400px" }} />`;
      } else {
        snippetNote = props
          ? `需要参数 ${required.join('、')}；文章里还没有可独立复制的用法。`
          : '组件的 Props 类型无法静态读取；先看源码或文章里的用法。';
      }

      return { ...w, props, description: leadingComment(w.source), sites, snippet, snippetNote };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}
