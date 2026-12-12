// Site navigation: three top-level sections (model structure / popular models / engineering), each with its own sidebar.
// One component can appear in several sections at once (e.g. MLA sits under “模型结构 · 注意力” (model structure · attention) and also on the DeepSeek-V3 model page).
import { parts } from './parts';
import { models, archGroups } from './models';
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
    items.push({ id: article.id, label: article.short, href: `${article.id}/`, parts: article.parts });
  }
  return items;
};
const fromFamily = (f: Family): NavGroup => ({ id: f.id, title: f.title, icon: f.icon, question: f.question, items: pages(f.items), parts: f.items, sub: f.sub });

export const sections: Section[] = [
  {
    id: 'structure',
    label: '模型结构',
    href: 'structure/',
    tagline: '一串 token（可以先当成词）进去，下一个 token 出来，中间每一步为什么这样设计',
    groups: structureFamilies.map(fromFamily),
  },
  {
    id: 'models',
    label: '热门模型',
    href: 'models/',
    tagline: '把真实模型拆开，看它们各自选了哪些组件、为什么',
    groups: archGroups.map((g) => ({ id: g.id, title: g.title, icon: 'Box', items: models.filter((m) => m.arch === g.id).map((m) => ({ id: m.id, label: m.name, href: `models/${m.id}/` })) })),
  },
  {
    id: 'systems',
    label: '工程实现',
    href: 'systems/',
    tagline: '同一个模型，怎么让成千上万个请求跑得又快又省',
    groups: systemsFamilies.map(fromFamily),
  },
  {
    id: 'post-training',
    label: '后训练',
    href: 'post-training/',
    tagline: '预训练之后，用指令、偏好和奖励把一个只会接下一个词的模型变成能用的助手',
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
