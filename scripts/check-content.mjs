// Build-time consistency checks for content that the TypeScript compiler cannot see.
// Run with `node scripts/check-content.mjs`; `npm test` runs it after the unit tests.
//
// Errors (exit 1):
//   - frontmatter is missing, unclosed or not a YAML mapping
//   - two components share an id, or parts.ts and catalog.ts disagree about an id
//   - an article's `question` differs from the same component's in parts.ts
//   - a merged article (src/data/articles.ts) is malformed: an unknown or doubly covered component,
//     components not adjacent in one catalog family, no MDX file, a covered component that still has
//     its own MDX file, or a covered component without its own `## <name>…` heading or <PartEssence>
//   - a catalog entry has no article
//   - an article has a missing/duplicate title, a dangling example link or an invalid trace
//   - missing thumbnails, broken prerequisites, duplicate navigation labels or dead shortcuts
//   - a <PartLink> target does not exist in parts.ts
//   - a <TkFigure> id has no figure
//   - a component used in the prose of an article is not imported in that file
// Warnings (printed, exit 0):
//   - a component id or figure id is computed rather than written literally
//   - the terminology blacklist matches
//
// Only the Node standard library plus `yaml` are used. parts.ts and catalog.ts are imported
// directly: Node strips the TypeScript types, so they stay the single source of truth.
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse as parseYaml } from 'yaml';

const ROOT = path.resolve(import.meta.dirname, '..');
const TOPICS = path.join(ROOT, 'src/content/topics/zh');

// Colloquial substitutes for standard terms (see the writing rules in AGENTS.md). Warnings only:
// “编号” is legitimate when quoting a config field name, so a human judges each hit.
const TERM_BLACKLIST = [{ pattern: /编号/g, hint: 'use “token ID”, “位置索引” or “序号” instead of “编号”' }];

const errors = [];
const warnings = [];
const rel = (p) => path.relative(ROOT, p);

const load = (p) => import(pathToFileURL(path.join(ROOT, p)).href);

const { parts } = await load('src/data/parts.ts');
const { structureFamilies, systemsFamilies, postTrainingFamilies } = await load('src/data/catalog.ts');
const { FRONTMATTER, attributesOf, stripBlocks, tagsOf } = await load('src/lib/mdx-tags.ts');
const { articles } = await load('src/data/articles.ts');
const { traces } = await load('src/figures/traces.ts');

// A duplicate id would silently shadow the earlier entry in every lookup below.
const partById = new Map();
for (const part of parts) {
  if (partById.has(part.id)) errors.push(`src/data/parts.ts: “${part.id}” is defined more than once`);
  partById.set(part.id, part);
}
const catalogIds = [...structureFamilies, ...systemsFamilies, ...postTrainingFamilies].flatMap((f) => f.items);

/** Frontmatter as a plain object. Returns {} when the block is unusable; the error is recorded. */
function readFrontmatter(source, file) {
  const match = source.match(FRONTMATTER);
  if (!match) {
    errors.push(`${rel(file)}: does not start with a frontmatter block closed by a --- line`);
    return {};
  }
  let data;
  try {
    data = parseYaml(match[1]);
  } catch (e) {
    errors.push(`${rel(file)}: frontmatter is not valid YAML (${String(e.message).split('\n')[0]})`);
    return {};
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    errors.push(`${rel(file)}: frontmatter is not a mapping`);
    return {};
  }
  return data;
}

/** Prose only: code, comments and imports removed, so a component name in an import is not a usage. */
const proseOf = (source) => stripBlocks(source, { inline: true }).replace(/^\s*import\s[^\n]*$/gm, '');

/** The local names an MDX file imports, from real import statements (not code samples). */
function importedNames(source) {
  const names = new Set();
  for (const m of stripBlocks(source).matchAll(/^[ \t]*import\s+([\s\S]*?)\s+from\s*['"][^'"]+['"]/gm)) {
    for (const part of m[1].replace(/[{}]/g, ' ').split(',')) {
      const id = part.trim().match(/^(?:(?:\*|[A-Za-z_$][\w$]*)\s+as\s+)?([A-Za-z_$][\w$]*)$/);
      if (id) names.add(id[1]);
    }
  }
  return names;
}

const files = (await readdir(TOPICS)).filter((f) => f.endsWith('.mdx'));
const pages = new Map();
const titleOwners = new Map();
const navOwners = new Map();
const usedTraces = new Set();

for (const name of files) {
  const file = path.join(TOPICS, name);
  const source = await readFile(file, 'utf8');
  const id = name.replace(/\.mdx$/, '');
  const prose = proseOf(source);
  const fm = readFrontmatter(source, file);
  const title = typeof fm.title === 'string' ? fm.title.trim() : '';
  if (!title) errors.push(`${rel(file)}: missing article title`);
  else if (titleOwners.has(title)) errors.push(`${rel(file)}: same title as ${titleOwners.get(title)}`);
  else titleOwners.set(title, rel(file));
  if (!/^[^：]+：[^：]+$/u.test(title)) errors.push(`${rel(file)}: expected an object and a specific claim separated by ：`);
  const nav = typeof fm.navTitle === 'string' ? fm.navTitle.trim() : '';
  if (!nav || navOwners.has(nav)) errors.push(`${rel(file)}: missing or duplicate short title “${nav}”`);
  navOwners.set(nav, file);
  if (!fm.takeaway?.trim()) errors.push(`${rel(file)}: missing takeaway`);
  if (!Array.isArray(fm.prerequisites) || new Set(fm.prerequisites).size !== fm.prerequisites.length) {
    errors.push(`${rel(file)}: prerequisites must be a list of unique routes`);
  }
  if (tagsOf(prose, 'p').filter(tag => attributesOf(tag, 'p').get('id')?.value === 'python-example').length !== 1) {
    errors.push(`${rel(file)}: expected a single Python example shortcut`);
  }
  if (!tagsOf(prose, 'TraceFigure').length) errors.push(`${rel(file)}: no calculation diagram`);
  // Topic.astro links to this target on every complete article.
  if (tagsOf(prose, 'h3').filter((tag) => attributesOf(tag, 'h3').get('id')?.value === 'worked-example').length !== 1) {
    errors.push(`${rel(file)}: expected one <h3 id="worked-example"> for the article shortcut`);
  }
  for (const tag of tagsOf(prose, 'TraceFigure')) {
    const attrs = attributesOf(tag, 'TraceFigure');
    const key = attrs.get('id')?.value;
    if (usedTraces.has(key)) errors.push(`${rel(file)}: duplicate trace “${key}”`);
    usedTraces.add(key);
    if (!key || !Object.hasOwn(traces, key)) errors.push(`${rel(file)}: unknown calculation trace “${key}”`);
    if (!attrs.get('caption')?.value?.trim()) errors.push(`${rel(file)}: missing calculation caption`);
  }
  pages.set(id, { file, fm, prose, imports: importedNames(source) });
}

for (const key of Object.keys(traces)) if (!usedTraces.has(key)) errors.push(`Unused diagram: ${key}`);

// Validate the graph at the article level: component URLs may redirect, but a
// prerequisite must be a first-class MDX route, not a redirect or a fragment.
const done = new Set();
function visit(id, trail) {
  if (done.has(id)) return;
  if (trail.includes(id)) {
    errors.push(`Prerequisite cycle: ${[...trail, id].join(' -> ')}`);
    return;
  }
  const { file, fm } = pages.get(id);
  for (const name of Array.isArray(fm.prerequisites) ? fm.prerequisites : []) {
    if (typeof name !== 'string' || !name.startsWith('zh/') || !pages.has(name.slice(3))) {
      errors.push(`${rel(file)}: no prerequisite route for ${name}`);
    } else visit(name.slice(3), [...trail, id]);
  }
  done.add(id);
}
for (const id of pages.keys()) visit(id, []);

// 0. Merged articles: one page explaining several components (src/data/articles.ts).
const articleById = new Map();
const coveredBy = new Map();
for (const article of articles) {
  const where = `src/data/articles.ts: article “${article.id}”`;
  if (articleById.has(article.id)) errors.push(`${where} is defined more than once`);
  if (partById.has(article.id)) errors.push(`${where} has the same id as a component`);
  articleById.set(article.id, article);
  if (!article.parts.length) errors.push(`${where} covers no components`);
  for (const id of article.parts) {
    if (!partById.has(id)) errors.push(`${where} covers “${id}”, which is not in parts.ts`);
    if (coveredBy.has(id)) errors.push(`${where} covers “${id}”, already covered by “${coveredBy.get(id)}”`);
    coveredBy.set(id, article.id);
  }
  const family = [...structureFamilies, ...systemsFamilies, ...postTrainingFamilies].find((f) => f.items.includes(article.parts[0]));
  const at = family ? article.parts.map((id) => family.items.indexOf(id)) : [];
  if (!family || at.some((i, k) => i < 0 || (k > 0 && i !== at[k - 1] + 1))) {
    errors.push(`${where}: its components must be adjacent, in the same order, in one catalog family`);
  }
}
/** Same normalization as src/lib/rehype-part-anchors.mjs: lowercase, spaces to hyphens. */
const headingKey = (text) => text.trim().toLowerCase().replace(/\s+/g, '-');

// 1. One question per component: the article's frontmatter and parts.ts must agree.
//    A merged article asks its own question, and has one section per component it covers.
for (const [id, page] of pages) {
  const article = articleById.get(id);
  if (article) {
    if (typeof page.fm.question !== 'string' || !page.fm.question.trim()) errors.push(`${rel(page.file)}: frontmatter has no non-empty “question”`);
    const headings = [...page.prose.matchAll(/^## +(.+)$/gm)].map((m) => headingKey(m[1].replace(/<[^>]+>|\*\*/g, '')));
    const essences = tagsOf(page.prose, 'PartEssence').map((text) => attributesOf(text, 'PartEssence').get('id')?.value);
    for (const partId of article.parts) {
      // Same rule as src/lib/rehype-part-anchors.mjs: the heading starts with the component id or its name.
      const keys = [partId, headingKey(partById.get(partId)?.name ?? partId)];
      if (!headings.some((h) => keys.some((k) => h.startsWith(k) && !/[a-z0-9]/.test(h.charAt(k.length))))) {
        errors.push(`${rel(page.file)}: no “## ${partById.get(partId)?.name ?? partId}…” heading, so the #${partId} anchor would not exist`);
      }
      if (!essences.includes(partId)) errors.push(`${rel(page.file)}: no <PartEssence id="${partId}" /> for the ${partId} section`);
    }
    continue;
  }
  if (coveredBy.has(id)) {
    errors.push(`${rel(page.file)}: “${id}” is covered by the merged article “${coveredBy.get(id)}”; remove this file`);
    continue;
  }
  const part = partById.get(id);
  if (!part) {
    errors.push(`${rel(page.file)}: not listed in src/data/parts.ts`);
    continue;
  }
  const question = typeof page.fm.question === 'string' ? page.fm.question.trim() : '';
  if (!question) {
    errors.push(`${rel(page.file)}: frontmatter has no non-empty “question”`);
  } else if (question !== part.question.trim()) {
    errors.push(
      `${rel(page.file)}: question differs from parts.ts\n    frontmatter: ${question}\n    parts.ts:    ${part.question.trim()}`,
    );
  }
}

// 2. Catalog and articles must cover each other, and parts.ts and catalog.ts must agree.
for (const id of catalogIds) {
  if (!partById.has(id)) errors.push(`src/data/catalog.ts: “${id}” has no entry in src/data/parts.ts`);
  else if (!pages.has(id) && !pages.has(coveredBy.get(id))) errors.push(`src/data/catalog.ts: “${id}” has no article`);
}
for (const id of partById.keys()) {
  if (!catalogIds.includes(id)) errors.push(`src/data/parts.ts: “${id}” has no entry in src/data/catalog.ts`);
}
for (const id of pages.keys()) {
  if (!catalogIds.includes(id) && !articleById.has(id)) errors.push(`src/content/topics/zh/${id}.mdx: not listed in src/data/catalog.ts or src/data/articles.ts`);
}
for (const article of articles) {
  if (!pages.has(article.id)) errors.push(`src/data/articles.ts: article “${article.id}” has no file src/content/topics/zh/${article.id}.mdx`);
}
const seen = new Set();
for (const id of catalogIds) {
  if (seen.has(id)) errors.push(`src/data/catalog.ts: “${id}” appears in more than one family`);
  seen.add(id);
}

// 3. Both legacy figures and localized mechanism plates are first-class illustrations.
const figuresSource = await readFile(path.join(ROOT, 'src/figures/parts.ts'), 'utf8');
const figuresStart = figuresSource.indexOf('const figs');
const figuresEnd = figuresSource.indexOf('function pending');
const figureBlock = figuresStart === -1 || figuresEnd === -1 ? '' : figuresSource.slice(figuresStart, figuresEnd);
if (!figureBlock) errors.push('src/figures/parts.ts: could not locate the `const figs` table');
const figureIds = new Set([...figureBlock.matchAll(/^ {2}(["']?)([\w-]+)\1:\s*\(/gm)].map((m) => m[2]));
if (figureBlock && figureIds.size === 0) errors.push('src/figures/parts.ts: `const figs` exists but no ids could be read from it');
const platesSource = await readFile(path.join(ROOT, 'src/figures/plates.ts'), 'utf8');
const plates = new Set([...platesSource.matchAll(/^ {2}(["']?)([\w-]+)\1:\s*\(/gm)].map(m => m[2]));
for (const part of parts) {
  if (!figureIds.has(part.id) && !plates.has(part.id)) errors.push(`No illustration for ${part.id}`);
}
for (const [id, page] of pages) {
  const members = articleById.get(id)?.parts ?? [id];
  const preview = page.fm.preview;
  if ((members.length > 1 || preview != null) && !members.includes(preview)) errors.push(`${id}: invalid preview “${preview}”`);
  for (const tag of tagsOf(page.prose, 'MechanismPlate')) {
    const attrs = attributesOf(tag, 'MechanismPlate');
    const name = attrs.get('id')?.value;
    if (!plates.has(name) || !attrs.get('caption')?.value?.trim()) errors.push(`${id}: missing plate or caption for ${name}`);
  }
}

// 4. TkFigure ids, read from the component's own branches so the list has one home.
const tkFigureSource = await readFile(path.join(ROOT, 'src/components/common/TkFigure.astro'), 'utf8');
const tkIds = new Set([...tkFigureSource.matchAll(/id === (["'])(fig\d+)\1/g)].map((m) => m[2]));
if (tkIds.size === 0) errors.push("src/components/common/TkFigure.astro: no `id === 'figN'` branch found");

// 5. Links and components used in the prose of articles.
for (const page of pages.values()) {
  for (const [tag, name] of [
    ['PartLink', 'id'],
    ['PartEssence', 'id'],
    ['TkFigure', 'id'],
  ]) {
    for (const text of tagsOf(page.prose, tag)) {
      const attr = attributesOf(text, tag).get(name);
      if (!attr) continue;
      if (attr.value !== null) {
        const id = attr.value;
        if ((tag === 'PartLink' || tag === 'PartEssence') && !partById.has(id)) errors.push(`${rel(page.file)}: <${tag} id="${id}"> does not exist in parts.ts`);
        if (tag === 'TkFigure' && !tkIds.has(id)) {
          errors.push(`${rel(page.file)}: <TkFigure id="${id}"> has no figure (known ids: ${[...tkIds].sort().join(', ')})`);
        }
      } else if (attr.dynamic) {
        warnings.push(`${rel(page.file)}: <${tag} ${name}> is an expression and cannot be checked statically`);
      }
    }
  }

  // A component used in the prose must be imported in the same file. The build reports this too,
  // but points at generated code; this message points at the file.
  for (const m of page.prose.matchAll(/<([A-Z][A-Za-z0-9_]*)[\s/>]/g)) {
    if (!page.imports.has(m[1])) errors.push(`${rel(page.file)}: <${m[1]}> is used but not imported`);
  }

  // Terminology warnings, one per hit.
  for (const { pattern, hint } of TERM_BLACKLIST) {
    for (const m of page.prose.matchAll(pattern)) warnings.push(`${rel(page.file)}: “${m[0]}” — ${hint}`);
  }
}

// 6. Key names in the tokenizer figure data that TkFigure reads.
const tkData = JSON.parse(await readFile(path.join(ROOT, 'src/data/tokenizer-figures.json'), 'utf8'));
for (const key of ['cuts', 'bytes', 'train', 'encode', 'pretok', 'rules', 'facts', 'emb']) {
  if (!(key in tkData)) errors.push(`src/data/tokenizer-figures.json: missing “${key}” (TkFigure reads it)`);
}

// 7. The page template must be valid when copied: real frontmatter and MDX comments.
const templateFile = path.join(ROOT, 'docs/templates/topic.mdx');
const template = await readFile(templateFile, 'utf8');
const templateFrontmatter = readFrontmatter(template, templateFile);
for (const key of ['title', 'navTitle', 'question', 'takeaway', 'prerequisites']) {
  if (!(key in templateFrontmatter)) errors.push(`docs/templates/topic.mdx: frontmatter has no “${key}”`);
}
if (template.includes('<!--')) errors.push('docs/templates/topic.mdx: uses an HTML comment; MDX needs {/* … */}');

for (const w of warnings) console.warn(`warning  ${w}`);
for (const e of errors) console.error(`error    ${e}`);

const summary = `${pages.size} articles (${articles.length} merged), ${parts.length} components, ${catalogIds.length} catalog entries`;
if (errors.length) {
  console.error(`\n${errors.length} error(s), ${warnings.length} warning(s) — ${summary}`);
  process.exit(1);
}
console.log(`content checks passed: ${summary}, ${warnings.length} warning(s)`);
