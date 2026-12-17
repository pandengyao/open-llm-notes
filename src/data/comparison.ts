import { kvModels, kvPayload } from './kv';
import { modelById, models } from './models';
import { modelEvidence } from './model-evidence';
import { partById } from './parts';
import layerPatterns from './layer-patterns.json';
import { variants, headScope } from './model-readings';
import { layerReading } from '../i18n/model-layers';
import { byKind } from './tones';

export const presets = [
  { title: 'GQA 与 MLA', a: 'qwen3-0.6b', b: 'deepseek-v3' },
  { title: 'MLA 加上稀疏筛选', a: 'deepseek-v3', b: 'deepseek-v3.2' },
  { title: '稠密与 MoE', a: 'qwen3.8-27b', b: 'gpt-oss-120b' },
  { title: '混合层与分层压缩', a: 'qwen3.8-27b', b: 'deepseek-v4-pro' },
] as const;

export const contextOptions = [2048, 8192, 16384, 32768, 65536, 131072, 262144, 524288, 1048576];
export const batchOptions = [1, 2, 4, 8, 16, 32];
export const precisions = [{ bits: 16, label: '16 位（BF16 / FP16）' }, { bits: 8, label: '8 位载荷' }, { bits: 4, label: '4 位载荷' }];
export const contextLabel = (tokens: number) => tokens === 1048576 ? '1M（1,048,576）' : `${tokens / 1024}K`;

const patterns: Record<string, string[]> = layerPatterns;
const number = (n: number | undefined) => n?.toLocaleString('en-US') ?? '待核实';

export function modelComparison(id: string) {
  const model = modelById[id];
  const evidence = modelEvidence(model);
  const kv = kvModels.find((entry) => entry.id === id)!;
  const layers = patterns[id];
  const attention = [...new Set(layers)].sort(byKind).map((kind) => ({
    name: layerReading(model, kind, 'zh').name,
    count: layers.filter((layer) => layer === kind).length,
  }));
  const a = model.attention;
  const scope = headScope(model);
  const dims = evidence && `${evidence.keyDim} / ${evidence.valueDim}`;
  const mla = a.parts.includes('mla');
  const headNote = evidence?.globalDim ? `窗口层 ${dims}，全局层 ${evidence.globalDim} / ${evidence.globalDim}` : dims ?? '待核实';
  const ffn = evidence?.ffn;
  const hidden = model.hidden;
  const extraPasses = model.loop ? (model.loop.to - model.loop.from) * (model.loop.passes - 1) : 0;
  const leadingDense = model.ffn.denseLayers ?? 0;
  const trailingDense = ffn?.trailingDenseLayers ?? 0;
  const denseLayers = model.ffn.experts ? leadingDense + trailingDense : model.layers;
  const denseLabel = [
    leadingDense ? `前 ${leadingDense} 层` : '',
    trailingDense ? `最后 ${trailingDense} 层` : '',
  ].filter(Boolean).join('和');
  const densePasses = denseLayers + (model.ffn.experts ? 0 : extraPasses);
  const expertPasses = ffn?.expertLayers ?? model.layers - denseLayers + (model.ffn.experts ? extraPasses : 0);
  const expertDim = ffn?.expertDim ?? 0;
  const sharedDim = ffn?.sharedDim ?? expertDim * (model.ffn.sharedExperts ?? 0);
  const routedHidden = ffn?.latentDim ?? hidden;
  const matrices = ffn?.matrices ?? 3;
  const routerMacs = hidden * ((model.ffn.experts ?? 0) * (ffn?.routers ?? 1) + Number(ffn?.sharedGate ?? false));
  const latentMacs = ffn?.latentDim ? 2 * hidden * routedHidden : 0;
  const denseMacs = matrices * hidden * (ffn?.denseDim ?? 0);
  const expertMacs = matrices * (routedHidden * expertDim * (model.ffn.activeExperts ?? 0) + hidden * sharedDim);
  const ffnMacs = ffn ? densePasses * denseMacs + expertPasses * (expertMacs + routerMacs + latentMacs) : null;
  const hasHybridMla = Boolean(evidence?.mlaHeads);
  const sharedGqa = layers.includes('swa') && layers.includes('gqa');
  const mechanisms = a.parts.map(id => model.cardLabel?.[id] ?? variants[id]?.name ?? partById[id]?.name ?? id);
  const rows = {
    hidden: number(model.hidden),
    layers: evidence?.blockCount ? `${evidence.blockCount} 个块，其中 ${model.layers} 个处理序列`
      : model.loop ? `${model.layers} 层权重，展开执行 ${model.layers + extraPasses} 层` : number(model.layers),
    mechanisms: mechanisms.join('、') + (sharedGqa ? '（窗口层与全局层均用 GQA）' : ''),
    attention: attention.map((item) => `${item.name} ${item.count} 层`).join('，'),
    heads: scope + number(a.heads),
    kvHeads: hasHybridMla ? `HCA ${a.kvHeads}，MLA-DSA ${evidence?.mlaHeads}（配置值）` : evidence?.globalHeads ? `窗口层 ${a.kvHeads}，全局层 ${evidence.globalHeads}` : `${scope}${a.kvHeads}${mla ? '（配置值）' : ''}`,
    headDim: hasHybridMla ? `HCA ${dims}，MLA-DSA ${evidence?.mlaKeyDim} / ${evidence?.mlaValueDim}` : scope + headNote,
    cache: hasHybridMla ? 'HCA 512 维共享条目；MLA-DSA 512 维 latent + 64 维独立 K' : a.kvLoraRank && mla ? `${a.kvLoraRank} 维 latent${a.ropeDim ? ` + ${a.ropeDim} 维独立 K` : ''}` : '见关键结构与估算明细',
    ffn: model.ffn.experts ? `MoE${ffn ? ` · ${ffn.activation}` : ''}${denseLabel ? `，${denseLabel}用稠密 FFN` : ''}` : `稠密 · ${ffn?.activation ?? model.ffn.parts.map((part) => partById[part]?.name ?? part).join('、')}`,
    experts: model.ffn.experts ? `${model.ffn.experts} 选 ${model.ffn.activeExperts}；共享 ${model.ffn.sharedExperts ?? '待核实'}` : '稠密 FFN',
    vocab: number(evidence?.vocab),
    context: `${number(kv.maxLen)} token`,
    total: evidence?.params ? `${evidence.params.exactCount ? '约 ' : ''}${number(evidence.params.total)} B${evidence.params.scope ? ` · ${evidence.params.scope}` : ''}` : '待核实',
    active: evidence?.params?.active ?? (model.ffn.experts ? '待核实' : '稠密 FFN 无专家路由'),
  };
  return { model, evidence, kv, rows, ffnMacs };
}

export const comparisonModels = models.map(({ id }) => modelComparison(id));
export type ComparisonModel = ReturnType<typeof modelComparison>;

export function comparisonMemory(item: ComparisonModel, tokens: number, batch: number, kvBits: number, weightBits: number) {
  const kv = tokens <= item.kv.maxLen ? kvPayload(item.kv, tokens, kvBits / 8).total * batch : null;
  const params = item.evidence?.params;
  const weights = params ? (params.exactCount ?? params.total * 1e9) * weightBits / 8 : null;
  return { kv, weights };
}
