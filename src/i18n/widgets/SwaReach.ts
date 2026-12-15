// Text for src/components/widgets/SwaReach.svelte (how far sliding-window attention reaches through L layers of
// window W). The formula L(W − 1) + 1 stays in the component.
import { widgetText, type Rich } from '../widget-text';

const zh = {
  aria: (w: number, layers: number, cover: number) => `窗口 ${w}、${layers} 层时，最上面一层的最后一个词能依赖到 ${cover} 个输入 token`,
  layerHead: '层', // narrow drawing: column header over the layer numbers
  input: '输入',
  layer: (n: number) => `第 ${n} 层`,
  key: '关键词',
  current: '当前词',
  distance: (d: number) => `相隔 ${d}`,
  layers: '层数', // followed by L
  layersValue: (n: number) => `${n} 层`,
  windowLabel: '窗口大小',
  window: '窗口', // followed by W
  layersUnit: '层',
  stats: {
    cover: { k: '能依赖到几个输入 token（含自己）', atStart: (reach: number, n: number): Rich => ['理论范围 ', { i: 'L' }, '(', { i: 'W' }, ` − 1) + 1 = ${reach}，这张图只有 ${n} 个输入，已经碰到开头`] },
    need: { k: (w: number) => `窗口 ${w} 时，碰到关键词要几层`, k2: (d: number, step: number) => `相隔 ${d} 个 token，每层最多往前多走 ${step} 个` },
    cache: { k: '每层缓存最多存几个 token', k2: '和层数、上下文长度都无关' },
  },
  states: {
    one: (w: number): Rich => [`只有 1 层时，当前词只看得到最近 ${w} 个 token，关键词在窗口外面，`, { cls: 'bad-t', text: '完全看不到' }, '。往右拖层数，看可见范围怎么一层层往前推。'],
    short: (layers: number, reach: number, missing: number, step: number) => `${layers} 层：可见范围推到了前面 ${reach} 个 token，还差 ${missing} 个才碰到关键词。每多一层，范围往前多走 ${step} 个。`,
    reached: (layers: number, w: number) => `${layers} 层：关键词进了可见范围。它没有被当前词直接看到，是一层层被中间的词转述过来的：每一层，范围里的每个词都先看过自己前面的 ${w} 个。`,
  },
  caption: '示意：40 个位置、关键词的位置都是虚构的。每一行是一层的输出，实色格子是最上面一层的当前词能间接依赖到的位置（可见锥）。“能依赖到”只说明信息有一条路传得过来，不保证传过来以后还清楚。真实模型的数：gpt-oss-120b 的 18 个窗口层（W = 128）接力最远 2,287 个 token；Mistral 7B 32 层、W = 4096，约 13.1 万个（脚本 scripts/swa/swa_reach.py）。',
};

export const swaReachText = widgetText('SwaReach', { zh });
