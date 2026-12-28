import { models, validateModels } from '../data/models';
import { isLive, topicsFor } from './edition';
const titles = topicsFor('models').filter((e) => e.group !== 'repository');
validateModels(
  models,
  titles.map((e) => e.id),
);
export const profiles = models
  .filter((m) => isLive(m.id))
  .map((m) => ({ ...m, ...titles.find((e) => e.id === m.id)! }));
export const featured = profiles
  .filter((m) => m.featured !== undefined)
  .sort((a, b) => a.featured! - b.featured!);
