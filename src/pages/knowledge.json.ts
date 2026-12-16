// A static, citable index, not a second copy of the articles. No client-side fetch.
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { readFileSync } from 'node:fs';
import { pageOf, partsOf, pathOf } from '../data/articles';
import { parts } from '../data/parts';
import { sectionOf } from '../data/nav';
import { experiments, experimentAnchor, type ExperimentId } from '../data/experiments';
import { learningPaths } from '../data/learning';
import { investigations, investigationSteps, lenses } from '../data/investigations';
import { modelKeys, modelPath, variants } from '../data/model-readings';
import { models } from '../data/models';
import { modelEvidence } from '../data/model-evidence';
import { attributesOf, stripBlocks, tagsOf } from '../lib/mdx-tags';
import { digest, evidenceFor } from '../lib/evidence';
import { manifest, observations, provenance } from '../lib/observations';
import snapshots from '../data/snapshots.json';

export const GET: APIRoute = async ({ site }) => {
  const base = new URL(import.meta.env.BASE_URL, site);
  const url = (path: string) => new URL(path, base).href;
  const entries = await getCollection('topics', e => e.id.startsWith('zh/'));
  const articles = entries.sort((a, b) => a.id.localeCompare(b.id, 'en')).map(entry => {
    const id = entry.id.slice(3);
    const { title, navTitle, question, takeaway, prerequisites, keywords } = entry.data;
    const source = `src/content/topics/${entry.id}.mdx`;
    const raw = readFileSync(source, 'utf8');
    const prose = stripBlocks(raw, { inline: true });
    const anchor = (hash: string) => url(pathOf(id, hash));
    const tags = (tag: string) => tagsOf(prose, tag).map(t => attributesOf(t, tag));
    const configs = tags('ConfigSample').map(attrs => {
      const key = attrs.get('model')?.value as keyof typeof snapshots;
      const file = attrs.get('file')?.value ?? 'config.json';
      const src = manifest().sources[key];
      const snapshot = snapshots[key];
      if (!src?.files[file]) throw new Error(`Unknown configuration: ${id}/${key}/${file}`);
      const fetched = 'extraFetch' in snapshot && (snapshot.extraFetch as Record<string, string>)[file] || snapshot.fetched;
      return { source: key, file, revision: src.sha, sha256: src.files[file], fetched,
        url: anchor(attrs.get('anchor')?.value ?? `config-${key}-${file}`),
        snapshot: url(`snapshots/${key}/${file}`), upstream: provenance(key).blob + file };
    });
    const runs = tags('FileRun').map(attrs => {
      const key = attrs.get('id')!.value!;
      return { id: key, url: anchor(`run-${key}`), script: `scripts/observations/${key}.py`,
        scriptSha256: observations().examples[key].sha256 };
    });
    const captures = tags('FileEvidence').flatMap(attrs => {
      const key = attrs.get('shot')?.value;
      if (!key) return [];
      const { model, file } = manifest().screenshots[key];
      return [{ id: key, source: model, file, url: anchor(`capture-${key}`), image: url(`observations/${key}.webp`) }];
    });
    const notes = evidenceFor(id);
    const sourceIds = new Set([
      ...configs.map(c => c.source),
      ...tags('FileEvidence').map(attrs => attrs.get('model')!.value!),
      ...notes.flatMap(note => note.file ? [note.file.source] : []),
    ]);
    const sources = [...sourceIds].map(key => {
      const s = provenance(key);
      return { id: key, repo: s.repo, revision: s.sha, fetched: s.date, url: s.tree, tag: s.tag,
        announcement: s.announcement, announced: s.release, license: s.license, licenseUrl: s.blob + s.licenseFile };
    });
    const labs = tags('Experiment').map(attrs => {
      const key = attrs.get('id')!.value as ExperimentId;
      return { id: key, ...experiments[key], url: anchor(experimentAnchor(key)) };
    });
    return {
      id, title, navTitle, question, takeaway, keywords, domain: sectionOf(id), url: url(pathOf(id)),
      source, mdxSha256: digest(raw), components: partsOf(id), prerequisites: prerequisites.map(p => p.id.slice(3)),
      workedExample: anchor('worked-example'), python: anchor('python-example'), conclusion: anchor('takeaway'),
      evidence: notes.map(note => ({ ...note, url: anchor(note.id) })),
      sources, configs, captures, runs, experiments: labs,
    };
  });
  const data = {
    schemaVersion: 1, language: 'zh-CN', base: base.href,
    sourceManifest: url('observations/sources.json'), observationRecords: url('observations/records.json'),
    articles,
    components: parts.map(({ id, name, full, relations }) => ({ id, name, full, article: pageOf(id), url: url(pathOf(id)), relations })),
    models: models.map(model => {
      const src = modelEvidence(model);
      if (!src) throw new Error(`Missing model source: ${model.id}`);
      return { id: model.id, name: model.name, url: url(`models/${model.id}/`), config: src.config,
        revision: src.revision, contextLayers: model.layers, hiddenSize: model.hidden, attentionHeads: model.attention.heads,
        readingTopics: modelKeys(model).filter(key => !variants[key]),
        readingVariants: modelKeys(model).filter(key => variants[key]).map(key => ({
          mechanism: key, name: variants[key].name, url: url(modelPath(key)),
        })) };
    }),
    paths: learningPaths.map(p => ({ id: p.id, title: p.title, url: url(`paths/${p.id}/`),
      steps: p.steps.map(step => 'reading' in step
        ? { question: step.question, url: url(`paths/${p.id}/#${step.reading.id}`) }
        : { topic: step.topic, question: step.question, url: url(pathOf(step.topic, step.anchor)), experiment: step.experiment }) })),
    lenses,
    investigations: investigations.map(item => ({ ...item, url: url(`paths/#${item.id}`),
      steps: investigationSteps(item).map(({ href, ...step }) => ({ ...step, url: url(href) })) })),
  };
  return Response.json(data);
};
