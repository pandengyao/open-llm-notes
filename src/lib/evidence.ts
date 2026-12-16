import { createHash } from 'node:crypto';
import { partsOf } from '../data/articles';
import { topicEvidence, type SourceNote } from '../data/topic-evidence';
import { manifest, provenance } from './observations';

export const digest = (text: string) => createHash('sha256').update(text).digest('hex');

function resolve(note: SourceNote) {
  if (!note.file) return { link: note.link };
  const { source, path, lines } = note.file;
  const src = provenance(source);
  if (!src.files.includes(path)) throw new Error(`Missing cited file: ${source}/${path}`);
  const range = lines ? `#L${lines[0]}-L${lines[1]}` : '';
  const filename = path.split('/').pop();
  return {
    link: { title: `${src.repo} · ${filename}${lines ? ` : ${lines.join('–')}` : ''}`, url: src.blob + path + range },
    revision: src.sha, fetched: src.date, license: src.license, licenseUrl: src.blob + src.licenseFile,
    sha256: manifest().sources[source].files[path],
  };
}

// Component citations survive article merges. Keys don't depend on list position.
export function evidenceFor(article: string) {
  const ids = new Set([article, ...partsOf(article)]);
  return [...ids].flatMap(subject => (topicEvidence[subject] ?? []).map(note => {
    const source = resolve(note);
    const id = `source-${subject}-${digest(source.link?.url ?? note.claim).slice(0, 12)}`;
    return { ...note, ...source, subject, id };
  }));
}
