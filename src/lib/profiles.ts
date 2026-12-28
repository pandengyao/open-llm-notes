import type { Entry } from '../data/catalog.ts';
import { models, validateModels } from '../data/models.ts';

// A reserved title is not a sourced profile. Only reviewed records can affect selection or comparison.
export function modelDirectory(titles: Entry[], isLive: (id: string) => boolean, records = models) {
  validateModels(
    records,
    titles.map((entry) => entry.id),
  );
  const profiles = records
    .filter((model) => isLive(model.id))
    .map((model) => ({ ...model, ...titles.find((entry) => entry.id === model.id)! }));
  const featured = profiles
    .filter((model) => model.featured !== undefined)
    .sort((a, b) => a.featured! - b.featured!);
  const selected = new Set(featured.map((model) => model.id));
  const directory = [...featured, ...titles.filter((entry) => !selected.has(entry.id))];
  return { profiles, featured, directory };
}
