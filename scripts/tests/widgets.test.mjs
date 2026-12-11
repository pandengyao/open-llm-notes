import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildWidgets, findSites, leadingComment, parseProps } from '../../src/lib/widgets.ts';

const MODULE = '../../../components/widgets/Foo.svelte';

test('parseProps reads one-line, multi-line, semicolon-free and quoted declarations', () => {
  const oneLine = `let { prompt, options, answer, explain }: Props = $props();\ninterface Props { prompt: string; options: string[]; answer: number; explain: string }`;
  assert.deepEqual(
    parseProps(oneLine).map((p) => [p.name, p.type, p.optional]),
    [
      ['prompt', 'string', false],
      ['options', 'string[]', false],
      ['answer', 'number', false],
      ['explain', 'string', false],
    ],
  );

  const multiLine = `interface Props {
    /** Whether to show the labels. */
    bins: number; // how many
    labels?: string[];
    mode: 'a' | 'b';
    rows: Array<{
      x: number;
    }>;
  }`;
  const props = parseProps(multiLine);
  assert.deepEqual(props.map((p) => p.name), ['bins', 'labels', 'mode', 'rows']);
  assert.equal(props[0].doc, 'how many');
  assert.equal(props[1].optional, true);
  assert.equal(props[2].type, "'a' | 'b'");
  assert.equal(props[3].type, 'Array<{ x: number; }>');

  const semicolonFree = `interface Props {\n  label?: string\n  count: number\n}`;
  assert.deepEqual(parseProps(semicolonFree).map((p) => [p.name, p.optional]), [['label', true], ['count', false]]);

  const braceInString = `interface Props { marker: '}'; count: number }`;
  assert.deepEqual(parseProps(braceInString).map((p) => [p.name, p.type]), [['marker', "'}'"], ['count', 'number']]);

  assert.deepEqual(parseProps(`type Props = { id: string; count?: number };`).map((p) => p.name), ['id', 'count']);
  assert.equal(parseProps(`type Props = SharedProps;`), null, 'an unreadable Props type is unknown, not empty');
  assert.deepEqual(parseProps(`const x = 1;`), [], 'a file without a Props type has no props');
});

test('leadingComment takes the file comment, not imports or directives', () => {
  const source = `// First line.\n// Second line.\nimport x from 'y';\n// Not part of it.`;
  assert.equal(leadingComment(source), 'First line. Second line.');
});

test('findSites follows aliased and multi-line imports and ignores code and comments', () => {
  const articles = [
    {
      id: 'a',
      source: `---\ntitle: "GQA: heads that share keys"\n---\nimport Bar from\n  '${MODULE}';\n\n## Usage\n\n<Bar client:visible={{ rootMargin: "400px" }} />\n`,
    },
    {
      id: 'c',
      source: `import Foo\n  from '${MODULE}';\n\n## Split\n\n<Foo />\n`,
    },
    {
      id: 'b',
      source: `import Foo from '${MODULE}';\n\n## Copy this\n\n\`<Foo />\` in prose, {/* <Foo /> */} and:\n\n~~~mdx\n<Foo />\n~~~\n`,
    },
  ];
  const sites = findSites({ name: 'Foo', modulePath: MODULE }, articles);
  assert.deepEqual(sites, [
    { page: 'a', title: 'GQA: heads that share keys', section: 'Usage' },
    { page: 'c', title: 'c', section: 'Split' },
  ]);
});

test('buildWidgets copies the real usage and never invents a value', () => {
  const widget = {
    name: 'Foo',
    file: 'src/components/widgets/Foo.svelte',
    modulePath: MODULE,
    source: `// Draws two heads.\n<script lang="ts">\n  interface Props { n: number; label?: string }\n  let { n, label = '' }: Props = $props();\n</script>`,
  };

  const used = buildWidgets(
    [widget],
    [
      {
        id: 'a',
        source: `---\ntitle: A\n---\nimport Bar from '${MODULE}';\n\n## One\n\n<Bar client:visible={{ rootMargin: "400px" }} n={3} />\n`,
      },
    ],
  )[0];
  assert.equal(used.description, 'Draws two heads.');
  assert.equal(used.sites.length, 1);
  assert.match(used.snippet, /^import Bar from/);
  assert.match(used.snippet, /n=\{3\}/);
  assert.doesNotMatch(used.snippet, /…/, 'no placeholder value in a copyable example');

  // Required props and no article to copy: no snippet rather than an invalid one.
  const unused = buildWidgets([widget], [])[0];
  assert.equal(unused.snippet, null);
  assert.match(unused.snippetNote, /n/);

  // No required props: a bare tag is valid.
  const optionalOnly = buildWidgets([{ ...widget, source: `interface Props { label?: string }` }], [])[0];
  assert.match(optionalOnly.snippet, /<Foo client:visible=\{\{ rootMargin: "400px" \}\} \/>/);

  // A usage that depends on a binding cannot be copied on its own, with or without arithmetic.
  const bound = buildWidgets(
    [{ ...widget, source: `interface Props { label?: string }` }],
    [
      { id: 'b', source: `import Foo from '${MODULE}';\n\n## One\n\n<Foo label={label} />\n` },
      { id: 'c', source: `import Foo from '${MODULE}';\n\n## Two\n\n<Foo label={count + 1} />\n` },
    ],
  )[0];
  assert.match(bound.snippet, /<Foo client:visible/, 'falls back to a self-contained tag');

  // An unreadable Props type is unknown, so no example is claimed.
  const unknown = buildWidgets([{ ...widget, source: `interface Props { n }` }], [])[0];
  assert.equal(unknown.snippet, null);
  assert.match(unknown.snippetNote, /Props/);

  assert.equal(parseProps(`interface Props extends Base { n: number }`), null, 'inherited props are unknown');
  assert.equal(parseProps(`type Props = {} & Base;`), null, 'intersected props are unknown');

  // A paired element carries children that cannot be copied faithfully; fall back to a bare tag.
  const paired = buildWidgets(
    [{ ...widget, source: `interface Props { label?: string }` }],
    [{ id: 'd', source: `import Foo from '${MODULE}';\n\n## One\n\n<Foo>text</Foo>\n` }],
  )[0];
  assert.match(paired.snippet, /<Foo client:visible/);
});
