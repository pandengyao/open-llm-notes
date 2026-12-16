// Models are an entry point alongside the three subjects. Only canonical pages belong to groups.
// One component can appear in several sections at once (e.g. MLA sits under “模型结构 · 注意力” (model structure · attention) and also on the DeepSeek-V3 model page).
import { parts } from './parts';
import { models, archGroups, type Model } from './models';
import { structureFamilies, systemsFamilies, postTrainingFamilies, type Family } from './catalog';
import { articleOf } from './articles';

export type SectionId = 'structure' | 'models' | 'systems' | 'post-training';

// A nav item is one page: a component's own page, or a merged article that covers several components (parts).
export interface NavItem { id: string; label: string; href: string; parts?: string[] }
// items are pages in reading order (what the sidebar and previous / next use); parts are the family's component ids
// in catalog order (what component cards use), unchanged by merged articles
export interface NavGroup { id: string; title: string; icon: string; question?: string; items: NavItem[]; parts?: string[]; sub?: Family['sub'] }
export interface Section { id: SectionId; label: string; href: string; tagline: string; groups: NavGroup[] }

const part = (id: string): NavItem => {
  const p = parts.find((x) => x.id === id);
  if (!p) throw new Error(`nav: unknown part ${id}`);
  return { id, label: p.name, href: `${id}/` };
};
// Components covered by one merged article collapse into a single item at the position of the first of them
const pages = (ids: string[]): NavItem[] => {
  const items: NavItem[] = [];
  for (const id of ids) {
    const article = articleOf[id];
    if (!article) { items.push(part(id)); continue; }
    if (items.some((item) => item.id === article.id)) continue;
    const missing = article.parts.filter((p) => !ids.includes(p));
    if (missing.length) throw new Error(`nav: article ${article.id} covers ${missing.join(', ')}, which are not in the same family`);
    items.push({ id: article.id, label: article.parts.map(id => part(id).label).join(' · '), href: `${article.id}/`, parts: article.parts });
  }
  return items;
};
const fromFamily = (f: Family): NavGroup => ({ id: f.id, title: f.title, icon: f.icon, question: f.question, items: pages(f.items), parts: f.items, sub: f.sub });
export const modelItem = (m: Model): NavItem => ({ id: m.id, label: m.name, href: `models/${m.id}/` });

export const sections: Section[] = [
  {
    id: 'models',
    label: '热门模型',
    href: 'models/',
    tagline: '对照公开配置，比较注意力布局、专家路由与缓存开销。',
    groups: archGroups.map((g) => ({ id: g.id, title: g.title, icon: 'Box', items: models.filter((m) => m.arch === g.id).map(modelItem) })),
  },
  {
    id: 'structure',
    label: '模型结构',
    href: 'structure/',
    tagline: '从文本到图像与声音，追踪输入怎样变成下一步预测。',
    groups: structureFamilies.map(fromFamily),
  },
  {
    id: 'systems',
    label: '工程实现',
    href: 'systems/',
    tagline: '从推理到训练，核算显存、通信与时延。',
    groups: systemsFamilies.map(fromFamily),
  },
  {
    id: 'post-training',
    label: '后训练',
    href: 'post-training/',
    tagline: '从示范、偏好与环境反馈构造训练信号。',
    groups: postTrainingFamilies.map(fromFamily),
  },
];

// Which section each component page belongs to: used to highlight the top tab and show the matching sidebar
export function sectionOf(id: string): SectionId {
  for (const s of sections) if (s.groups.some((g) => g.items.some((i) => i.id === id || i.parts?.includes(id)))) return s.id;
  return 'structure';
}

// Every component must appear in some section; any that are missing fail the build
const listed = new Set(sections.filter((s) => s.id !== 'models').flatMap((s) => s.groups.flatMap((g) => g.parts ?? [])));
const missing = parts.filter((p) => !listed.has(p.id)).map((p) => p.id);
if (missing.length) throw new Error(`nav: parts not in any section: ${missing.join(', ')}`);

// Previous / next: the two pages adjacent in sidebar order within the same section (continuing across group boundaries)
export function neighbors(section: SectionId, id: string): { prev?: NavItem & { group: string }; next?: NavItem & { group: string } } {
  const sec = sections.find((x) => x.id === section);
  if (!sec) return {};
  const flat = sec.groups.flatMap((g) => g.items.map((i) => ({ ...i, group: g.title })));
  const i = flat.findIndex((x) => x.id === id);
  if (i < 0) return {};
  return { prev: flat[i - 1], next: flat[i + 1] };
}
