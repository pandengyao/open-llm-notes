import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parse as parseYaml } from 'yaml';
import { correctionUrl, editFileUrl } from '../../src/lib/contribute.ts';

const form = parseYaml(readFileSync(new URL('../../.github/ISSUE_TEMPLATE/correction.yml', import.meta.url), 'utf8'));

test('correctionUrl prefills Chinese titles, URLs and reserved characters', () => {
  const title = '为什么要除以 √d？注意力缩放 & 数值稳定性 #1';
  const url = 'https://pandengyao.github.io/open-llm-notes/attention-scaling/';
  const href = correctionUrl({ title, url });
  const parsed = new URL(href);

  assert.equal(parsed.searchParams.get('template'), 'correction.yml');
  assert.equal(parsed.searchParams.get('title'), `[correction] ${title}`);
  assert.equal(parsed.searchParams.get('page_title'), title);
  assert.equal(parsed.searchParams.get('page_url'), url);
  assert.ok(!href.includes(' '), 'spaces must be encoded');
  assert.equal(href.split('?')[1].split('&').length, 4, 'each prefill is one parameter');
});

test('every prefilled field exists in the issue form with the same id', () => {
  const ids = new Set(form.body.flatMap((field) => (field.id ? [field.id] : [])));
  for (const id of ['page_title', 'page_url', 'problem', 'suggestion', 'reference', 'offer']) {
    assert.ok(ids.has(id), `correction.yml has no field id “${id}”`);
  }
});

test('editFileUrl points at the collection file', () => {
  assert.equal(
    editFileUrl('zh/tokenizer'),
    'https://github.com/pandengyao/open-llm-notes/edit/main/src/content/topics/zh/tokenizer.mdx',
  );
});
