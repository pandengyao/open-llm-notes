// Text for src/components/widgets/BatchSlots.svelte (8 requests on 4 slots under static and continuous batching).
// The request lengths and the schedule stay in the component.
import { widgetText } from '../widget-text';

const zh = {
  sets: { wide: '长短悬殊', same: '长度一样', one: '一条特别长' },
  modes: { static: '静态批处理', cont: '连续批处理' },
  gridLabel: (mode: string, steps: number, wait: number) => `${mode}：4 个槽位共用 ${steps} 步做完 8 个请求，其中 ${wait} 个格子在有请求排队时空着`,
  step: '第几步',
  slot: (n: number) => `槽 ${n}`,
  // Time axis: two lines on phones, one line in the wide drawing
  timeNarrow: ['时间 →（每格一步，每步每个请求生成 1 个词）', '竖线是最后一个请求做完的时刻'],
  timeWide: '时间（每格一步，每步每个请求生成 1 个词）→ 竖线是最后一个请求做完的时刻',
  modesLabel: '调度方式',
  setsLabel: '一组请求',
  setsLab: '换一组请求',
  lensIntro: '8 个请求，各要生成：',
  // The request number is drawn in italics between pre and post
  len: { pre: '', post: (n: number) => ` 号 ${n} 个词` },
  legend: { run: '实心：这个槽这一步在生成（格子里的数字是请求号）', wait: '红框：槽位空着，可是还有请求在排队', none: '虚线框：槽位空着，因为已经没有请求可补' },
  stats: {
    steps: { k: '全部做完共用几步', k2: (other: string, t: number) => `${other}：${t} 步` },
    wait: { unit: '格', k: '有请求排队，槽位却空着', k2: (other: string, n: number, b: number, t: number) => `${other}：${n} 格；共 ${b} × ${t} = ${b * t} 格` },
    mean: { k: '请求平均在第几步出完最后一个词', k2: (other: string, mean: string) => `${other}：${mean}（从 0 时刻开始排队算）` },
  },
  states: {
    static: '静态批处理：每 4 个请求编成一组，整组做完才换下一组。组里先做完的请求，槽位只能空着（红框）等最长的那个。',
    staticBySet: ['第一组里 1 号要 9 步，另外三个 2、5、3 步就做完了，后面的请求一个也进不来。', '这组请求一样长、又同时到达，没有谁需要等，所以和连续批处理完全一样。', '1 号请求要 12 步，同组的另外 3 个 2 步就做完，其余 10 步槽位全空着。'],
    cont: (from: number, to: number, tFrom: number, t: number) => `连续批处理：每一步结束，做完的请求立刻让出槽位，排队的下一个请求补进去。${from} 个红框变成 ${to} 个，总步数 ${tFrom} → ${t}。`,
    contBySet: ['空着的格子只剩队尾没有请求可补的几格（虚线框）。', '这组请求一样长、又同时到达，没有谁提前做完，所以和静态批处理完全一样。', '总步数仍由 1 号这条长请求决定（12 步）。后面的虚线框是因为只剩它一个请求在跑，没有更多请求可补：能用满多少，还取决于请求够不够多。'],
  },
  caption: '示意：8 个请求在 0 时刻同时排队，4 个槽位，请求长度是手工选的。假设一步的耗时和批里有几个请求无关（解码受显存带宽限制，token 少时近似成立，见 Sarathi-Serve 图 6），预填充不单独计步（下一页讲它怎么插进来）。静态批处理对应论文里的 request-level batching（FasterTransformer），连续批处理对应 iteration-level scheduling（Orca，Yu 等 2022，OSDI；Kwon 等 2023，arXiv 2309.06180，§2.3 的描述）。计算脚本：scripts/continuous-batching/schedule_sim.py。',
};

export const batchSlotsText = widgetText('BatchSlots', { zh });
