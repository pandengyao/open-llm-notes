// Static evidence; never fetch upstream in a reader's browser or during a build.
import { readFileSync } from 'node:fs';

interface Source {
  repo: string; sha: string; date: string; host: 'hf' | 'github';
  license: string; licenseFile: string; tag?: string;
  release?: string; announcement?: string;
  files: Record<string, string>;
  header?: { file: string; length: number; sha256: string };
}
interface Capture {
  model: string; file: string; first: number; last: number;
  width: number; height: number; captured: string; entries?: number[];
}
interface Tensor { dtype: string; shape: number[] }
interface Manifest { sources: Record<string, Source>; screenshots: Record<string, Capture> }
interface Observations {
  tensors: Record<string, Record<string, Tensor>>;
  tokenizer: { message: { role: string; content: string }[]; ids: number[]; decoded: string[]; pieces: string[]; prompt: string };
  examples: Record<string, { stdout: string; sha256: string }>;
  versions: Record<string, string>;
}
// Public files are not imported by Vite. Re-read on a dev request so that
// re-recording Python output doesn't leave a stale module in the dev server.
function loader<T>(name: string) {
  const read = (): T => JSON.parse(readFileSync(`public/observations/${name}.json`, 'utf8'));
  let saved: T | undefined;
  return () => import.meta.env.DEV ? read() : (saved ??= read());
}
export const manifest = loader<Manifest>('sources');
export const observations = loader<Observations>('records');
export const observationRoot = `${import.meta.env.BASE_URL}observations/`;
export function provenance(id: string) {
  const s = manifest().sources[id];
  if (!s) throw new Error(`Unknown observation source: ${id}`);
  const site = s.host === 'hf' ? 'https://huggingface.co' : 'https://github.com';
  const base = `${site}/${s.repo}`;
  const blob = `${base}/blob/${s.sha}/`;
  const tree = `${base}/tree/${s.sha}`;
  return { ...s, tree, blob, files: Object.keys(s.files) };
}
