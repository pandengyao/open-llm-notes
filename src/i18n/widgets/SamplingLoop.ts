// Text for src/components/widgets/SamplingLoop.svelte (Qwen3-0.6B-Base generating 160 tokens greedily and with
// sampling, and where it repeats itself). The openings and generated text are measured data in sampling-loop.json.
import { widgetText } from '../widget-text';

const zh = {
  runs: { greedy: '贪心', s0: '采样第 1 次', s1: '采样第 2 次', s2: '采样第 3 次' } as Record<string, string>,
  lapsOff: (sampled: boolean) => (sampled ? '当前是采样结果：这一项只对贪心结果算' : '这个开头的贪心结果末尾不是严格的短循环，没有算'),
  notes: {
    greedyLoop: (n: number, hits: number) => `贪心：每一步都选第一名。陷入“我读了两遍，感觉非常有趣，”的循环以后就出不来了，${n} 个 token 里有 ${hits} 个在重复前文。`,
    greedyRepeat: (n: number, hits: number) => `贪心：第一段故事讲完，又从“有一天”开始一字不差地讲了一遍，${n} 个 token 里有 ${hits} 个在重复前文。`,
    head: '采样（温度 0.7、top-p 0.8、top-k 20）',
    stuck: (head: string, n: number, hits: number) => `${head}也会陷入循环：这一次 ${n} 个 token 里有 ${hits} 个在重复前文。采样降低了陷入循环的可能，但不能保证避免。`,
    some: (head: string, n: number, hits: number) => `${head}：这一次 ${n} 个 token 里有 ${hits} 个在重复前文，重复的片段不少，但没有锁死在同一段循环里。`,
    free: (head: string, n: number, hits: number) => `${head}：这一次 ${n} 个 token 里只有 ${hits} 个在重复前文。每一步按概率抽，偶尔抽到第二、三名，就跳出了原来的循环。`,
  },
  ctxLabel: '开头',
  ellipsis: '……',
  runsLabel: '怎么生成',
  // Chart title, on two lines, then where the data comes from
  lapsTitle: ['同一段循环第几次出现', '模型给它的平均概率'],
  lapsSrc: '“书店”的贪心结果',
  stats: {
    rep: { k: '在重复前文的 token（红底）', k2: (n: number, hits: number) => `${n} 个 token 里 ${hits} 个：以它结尾的 4 个 token 前面出现过` },
    laps: { k: (n: number) => `循环第 1 次 → 第 ${n} 次出现时的平均概率`, k2: '只对“书店”的贪心结果算：每重复一次，模型对这段循环更有把握' },
  },
  caption: 'Qwen3-0.6B-Base 实测（float32），每次生成 160 个 token，不提前停。采样用 Qwen3 模型卡给非思考模式的推荐设置：温度 0.7、top-p 0.8、top-k 20，随机种子 0、1、2。红底是在重复前文的 token，读数是红底 token 占全部 160 个的比例。“平均概率”是模型给这段循环里每个 token 的概率取平均，做法同 Holtzman 等 2019（arXiv 1904.09751）图 4。只跑了两个开头、各三次采样，不能代表陷入循环的频率。↵ 是换行。',
};

export const samplingLoopText = widgetText('SamplingLoop', { zh });
