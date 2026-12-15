// Text for src/components/widgets/GqaMerge.svelte (perplexity after merging the KV groups of a trained Qwen3-0.6B-Base
// without further training). Measured perplexities stay in the component; each row's label and note are keyed by its id.
import { widgetText } from '../widget-text';

const zh = {
  rows: {
    base: { label: '原模型：8 组', note: '基线。困惑度 16.6 可以粗略理解成每一步像在 17 个词里均匀地挑。' },
    g16: { label: '复制成 16 组（MHA 的形状）', note: '一点也不变：组内的 K、V 本来就一样，复制一份等于什么都没改。' },
    g4: { label: '两两取平均：4 组', note: '比均匀随机猜测（约 15 万）还差一倍。两组原来的 K、V 表示被平均改掉了，是可能的原因；这个实验没有单独验证。' },
    g2: { label: '取平均：2 组', note: '再合并一半，退化得更彻底。' },
    g1: { label: '取平均：1 组（MQA 的形状）', note: '所有头共用一组。困惑度 757 万，比均匀随机猜测还差 50 倍：模型给真正下一个词的概率比随机猜测还低。这是没训练就改成 MQA 形状的代价，不是 MQA 本身的代价：训练好的 MQA 只比 MHA 差一点。' },
    mean: { label: '两两取平均：4 组', note: '两组 K、V 的投影矩阵逐元素取平均。' },
    first: { label: '每两组只留前一组：4 组', note: '直接丢掉一半的 K、V，比取平均还差 10 倍。GQA 论文也发现取平均比只留一组好。' },
    l1: { label: '只合并第 1 层', note: '只动最靠近输入的那一层，困惑度就到了 662。为什么偏偏是第 1 层，这里还没查清楚。' },
    l14: { label: '只合并第 14 层', note: '只动中间一层，几乎没有影响。' },
    l28: { label: '只合并第 28 层', note: '只动最后一层，也几乎没有影响。' },
    skip1: { label: '只放过第 1 层，其余合成 4 组', note: '第 1 层不动，其余 27 层照样合并：从 30 万降到 2,952，仍然比原模型差 178 倍。其余层都已合并时，恢复第 1 层能挽回约 47% 的额外交叉熵；但各层的影响会相互作用，这不等于第 1 层单独贡献一半。' },
    k: { label: '只合并 K（V 不动）', note: '只动 key：每个头还是用自己的 q，但拿来比的 key 被混在一起，这一层的打分先乱了。' },
    v: { label: '只合并 V（K 不动）', note: '只动 value：在一层里输入不变时，这一层的打分不受影响，交出去的内容被混在一起。但这里 28 层全改了，变化会传给后面每一层的打分。比只合并 K 好一些，但同样明显退化。' },
  },
  sets: {
    groups: { label: '合成几组', cond: '相邻的 KV 组取平均（或复制），全部 28 层；8 × 1024 个 token，不补训练' },
    ways: { label: '怎么合并', cond: '8 组合成 4 组，全部 28 层；两种合并办法对比' },
    layers: { label: '合并哪些层', cond: '相邻 KV 组取平均，8 组合成 4 组；只改选中的层，其余层保持原样' },
    kv: { label: '只合并 K 或 V', cond: '相邻组取平均，全部 28 层；只改 K 投影或只改 V 投影' },
  },
  tabsLabel: '合并方式',
  ticks: { 10: '10', 100: '100', 1000: '1 千', 10000: '1 万', 100000: '10 万', 1000000: '100 万', 10000000: '1 千万' } as Record<number, string>,
  guess: '均匀随机猜测 15 万',
  reveal: '看实测结果',
  revealHint: '先在上面猜一猜',
  ratio: (r: number) => (r < 1.005 ? '不变' : r < 10 ? `× ${r.toFixed(2)}` : `× ${Math.round(r).toLocaleString('en-US')}`),
  stats: { ppl: '困惑度（越低越好）', ratio: (base: number) => `和原模型比（${base}）` },
  prompt: '先在上面猜一猜，再点“看实测结果”。',
  caption: 'Qwen3-0.6B-Base 实测：WikiText-2 测试集前 8 × 1024 个 token，float32，合并后不再训练。柱子是对数刻度，从原模型的 16.59 画起，每一格是 10 倍；虚线是从 151,936 个词里均匀随机猜测的困惑度。点任意一行，下面写它的数字和说明。脚本在仓库的 scripts/gqa/ 下。',
};

export const gqaMergeText = widgetText('GqaMerge', { zh });
