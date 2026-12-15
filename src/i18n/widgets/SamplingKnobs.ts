// Text for src/components/widgets/SamplingKnobs.svelte (Qwen3-0.6B-Base's next-token distribution under temperature,
// top-k, top-p and min-p). The openings and probabilities are measured data in the component's JSON.
import { widgetText } from '../widget-text';

const zh = {
  modes: { temp: '温度', topk: 'top-k', topp: 'top-p', minp: 'min-p' },
  noCut: '不截',
  notes: {
    greedy: (top: string) => `温度 0 就是贪心：永远选第一名“${top}”。每一步都这样选，同一个开头永远接出同一段话。`,
    t1: (n: string, tail: string) => `温度 1：按模型原样的分布抽。300 名以后的 ${n} 个 token 单个都几乎不可能，合起来却有 ${tail}%。`,
    sharper: '差距被放大：高的更高',
    flatter: '差距被压平：低的变高',
    temp: (t: number, dir: string, top: string, from: string, to: string, tailFrom: string, tailTo: string) => `logit 除以 ${t}，${dir}。“${top}”从 ${from}% 变成 ${to}%，300 名以后合计从 ${tailFrom}% 变成 ${tailTo}%。`,
    all: '不截断：所有 token 都留着。',
    topk: (k: string, mass: string) => `只留概率最高的 ${k} 个，它们原来合计 ${mass}%；其余清零，留下的重新归一化成 100%。`,
    topp: (p: string, kept: string) => `从高到低累加，加到 ${p}% 为止：这个开头要 ${kept} 个 token 才够。分布越平，留下的越多。`,
    minp: (p0: string, m: number, gate: string, kept: string) => `门槛 = 第一名的概率 ${p0}% × ${m} = ${gate}%，低于它的都清零：留下 ${kept} 个。第一名越有把握，门槛越高。`,
  },
  // Column labels; the line break splits them in two
  groups: { mid: (n: number) => `第 11–${n} 名\n合计`, tail: (n: number) => `${n} 名以后\n合计` },
  ctxLabel: '开头',
  ellipsis: '……',
  modesLabel: '调节哪个参数',
  knob: { temp: '温度 T', topk: '保留个数 k', topp: '累计到 p', minp: '门槛比例' },
  fixed: { temp: '不截断，只改温度', cut: '温度固定为 1，只改截断' },
  chartLabel: (top: string, p: string, n: number, tail: string) => `下一个 token 的概率：第一名“${top}”${p}%，${n} 名以后合计 ${tail}%`,
  draw: '按这个分布抽 20 次',
  unknown: '？',
  drawHint: '点击按钮，查看同一个开头每次接出什么（一次可能的结果）',
  stats: {
    top: { k: (w: string) => `第一名“${w}”`, k2: (p: string) => `温度 1、不截断时是 ${p}%` },
    tail: { k: (n: number) => `${n} 名以后合计`, k2: (hits: number | null, p: string) => (hits !== null ? `这 20 次里抽到 ${hits} 次（画成“？”）` : `温度 1、不截断时是 ${p}%`) },
    kept: { k: '还能抽到的 token（概率不为 0）', k2: (v: string) => `词表一共 ${v} 个` },
  },
  caption: 'Qwen3-0.6B-Base 实测的下一个 token 分布（float32），不是示意。淡灰虚线框是温度 1、截断前的分布，实色柱是调整并重新归一化以后的分布；“×”表示被截掉，温度 0 时第一名以外的概率都是 0。300 名以后的 token 按 logit 分箱计算，合计概率和逐个计算相差不到 0.01 个百分点。抽样用固定种子，每点一次换一批随机数；黑字是前 10 名，灰字是第 11–300 名，“？”是 300 名以后的某个 token（数据里没有存它的文字）。按名次分组只是统计，排名低不等于不能作为续写。↵ 是换行。',
};

export const samplingKnobsText = widgetText('SamplingKnobs', { zh });
