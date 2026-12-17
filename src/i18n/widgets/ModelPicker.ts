import type { archGroups } from '../../data/models';
import { widgetText } from '../widget-text';

type Group = (typeof archGroups)[number];
const groups: Record<Group['id'], string> = {
  full: 'Full attention',
  window: 'Sliding window and global attention',
  sparse: 'Sparse or compressed attention',
  linear: 'Linear attention hybrids',
};

export const modelPickerText = widgetText('ModelPicker', {
  zh: {
    featured: '精选模型', choose: '选择模型', general: '通用结构', all: '全部模型', list: '模型',
    expand: (n: number) => `展开精选（${n}）`, collapse: '收起精选',
    placeholder: '搜索模型或厂商', search: '搜索模型',
    empty: (q: string) => `没有找到“${q}”。`,
    group: (g: Group) => g.title,
  },
  en: {
    featured: 'Featured models', choose: 'Choose a model', general: 'Generic', all: 'All models', list: 'Models',
    expand: (n: number) => `Show featured (${n})`, collapse: 'Collapse featured',
    placeholder: 'Model or developer', search: 'Search models',
    empty: (q: string) => `No matches for “${q}”.`,
    group: (g: Group) => groups[g.id],
  },
});
