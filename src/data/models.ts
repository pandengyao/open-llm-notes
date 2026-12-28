// Records attach to an existing catalog entry. No profile or metadata is invented for empty slots.
export interface Model {
  id: string;
  config: string;
  revision: string;
  license: string;
  captured: string;
  layers: number;
  width: number;
  featured?: number;
}
export const models: Model[] = [];
export function validateModels(rows: Model[], ids: string[]) {
  const seen = new Set<string>(),
    ranks = new Set<number>();
  for (const row of rows) {
    if (
      !ids.includes(row.id) ||
      seen.has(row.id) ||
      !row.license.trim() ||
      !/^\d{4}-\d{2}-\d{2}$/.test(row.captured) ||
      !/^[a-f0-9]{40}$/.test(row.revision) ||
      !row.config.startsWith('https://huggingface.co/') ||
      !row.config.endsWith('/resolve/' + row.revision + '/config.json') ||
      ![row.layers, row.width].every((n) => Number.isSafeInteger(n) && n > 0)
    )
      throw new Error(`Invalid profile: ${row.id}`);
    seen.add(row.id);
    if (row.featured !== undefined) {
      if (!Number.isSafeInteger(row.featured) || row.featured <= 0 || ranks.has(row.featured))
        throw new Error(`Invalid feature order: ${row.id}`);
      ranks.add(row.featured);
    }
  }
}
