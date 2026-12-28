import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';

// Exercise Astro itself, never mutate the author's catalog, reviews or working drafts.
test('a preview environment cannot expose draft or review text and assets in a build', (t) => {
  const root = resolve(import.meta.dirname, '../..');
  const work = mkdtempSync(join(tmpdir(), 'notes-check-'));
  t.after(() => rmSync(work, { recursive: true, force: true }));
  for (const name of [
    'src',
    'public',
    'astro.config.mjs',
    'svelte.config.js',
    'tsconfig.json',
    'package.json',
  ]) {
    cpSync(join(root, name), join(work, name), {
      recursive: true,
      filter: (file) => file !== join(root, 'src/content/topics'),
    });
  }
  symlinkSync(join(root, 'node_modules'), join(work, 'node_modules'), 'junction');
  writeFileSync(join(work, 'src/data/reviews.json'), '{}');
  const marker = randomUUID();
  for (const [id, state] of [
    ['moe', 'draft'],
    ['attention', 'review'],
  ]) {
    const path = join(work, 'src/content/topics/zh', `${id}.mdx`);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, `---\nstate: ${state}\n---\n\nimport './${id}.css';\n\n${marker}\n`);
    writeFileSync(join(dirname(path), `${id}.css`), `.private-${id} { content: "${marker}"; }`);
  }
  for (const mode of ['production', 'development']) {
    execFileSync(process.execPath, [join(root, 'node_modules/astro/bin/astro.mjs'), 'build'], {
      cwd: work,
      env: { ...process.env, NODE_ENV: mode, NOTES_PREVIEW: '1', ASTRO_TELEMETRY_DISABLED: '1' },
      stdio: 'pipe',
    });
    const dist = join(work, 'dist');
    for (const file of readdirSync(dist, { recursive: true, withFileTypes: true })) {
      if (!file.isFile()) continue;
      const output = readFileSync(join(file.parentPath, file.name));
      assert.ok(!output.includes(marker), `Unexpected ${mode} content: ${file.name}`);
    }
    for (const id of ['moe', 'attention']) {
      const html = readFileSync(join(dist, id, 'index.html'), 'utf8');
      assert.match(html, /<article[^>]*>ToDo<\/article>/);
      assert.match(html, /name="robots" content="noindex"/);
    }
    assert.deepEqual(JSON.parse(readFileSync(join(dist, 'knowledge.json'), 'utf8')).articles, []);
  }
});
