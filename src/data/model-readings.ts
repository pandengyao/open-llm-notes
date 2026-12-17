// A model mechanism is not necessarily the component used to teach it. Only `topic`
// participates in article resolution. `legacy` keeps bookmarked card fragments stable.
import { pathOf } from './articles.ts';
import type { Model } from './models';
import type { PlateId } from '../i18n/plates';

interface Variant {
  name: string;
  topic: string;
  anchor?: string;
  legacy: string;
  plate?: PlateId;
  scope: string;
  link: string;
}

export const variants: Record<string, Variant> = {
  qsa: { name: 'QSA', topic: 'kv-cache', anchor: 'qsa-cache', legacy: 'dsa', plate: 'qsa',
    scope: '按块选取 · 图中预算缩为 1 块', link: 'Qwen4：选择预算与缓存增量' },
  'qsa-next': { name: 'QSA', topic: 'dsa', anchor: 'qsa-next', legacy: 'dsa', plate: 'qsa',
    scope: '按块选取 · 图中预算缩为 1 块', link: 'Flash-Next：块选择与逐位置选择' },
  csa2: { name: 'CSA2', topic: 'csa', anchor: 'csa2', legacy: 'csa', plate: 'csa2',
    scope: '全局分支 · 16 个输入位置', link: 'V4.1-Flash：跨层共享与可见上限' },
  'block-sparse': { name: '分块稀疏注意力', topic: 'dsa', anchor: 'minimax-blocks', legacy: 'dsa', plate: 'block-sparse',
    scope: '单个索引头 · 缩为每块 3 个位置、选 2 块', link: 'MiniMax：块内最大值与局部优先' },
  kpool: { name: 'DSA · KPool', topic: 'dsa', anchor: 'glm-kpool', legacy: 'dsa', plate: 'kpool',
    scope: '门控池化 · 图中预算缩为 1 块', link: 'GLM-5.3-Flash：索引键怎样合并' },
  'output-gate': { name: '注意力输出门控', topic: 'attention-sink', anchor: 'worked-example', legacy: 'attention-sink', plate: 'output-gate',
    scope: '通用示意 · 门控聚合结果，不是虚拟分数', link: '对照虚拟 sink 与输出门控' },
  'gated-residual': { name: 'Gated Residual', topic: 'hyper-connections', anchor: 'gated-residual', legacy: 'hyper-connections', plate: 'gated-residual',
    scope: '四路门控读写 · 非 mHC 双随机混合', link: '门控读写与 mHC 的区别' },
  'relative-bias': { name: '相对位置偏置', topic: 'nope', anchor: 'inkling-bias', legacy: 'nope', plate: 'relative-bias',
    scope: '按相对距离取偏置 · 不是 NoPE', link: 'Inkling：不旋转也能编码距离' },
};

export function modelKeys(m: Model): string[] {
  // Analogies live in `related`, never in the reverse index or comparison rows.
  return [...m.attention.parts, ...m.ffn.parts, ...m.position, ...m.extras];
}

export function modelPath(key: string): string {
  const target = variants[key];
  return target ? pathOf(target.topic, target.anchor) : pathOf(key);
}

// Layer patterns describe service and storage classes. Resolve the specific mechanism
// before choosing a lesson, rather than sending all block selection to DeepSeek DSA.
export function layerKey(m: Model, kind: string): string {
  // Window and global layers can both share heads. The strip distinguishes visibility.
  if (kind === 'gqa' && m.attention.parts.includes('swa')) return 'attention';
  if (kind.startsWith('csa2-')) return 'csa2';
  if (kind === 'dsa' && m.attention.parts.includes('kpool')) return 'kpool';
  if (kind === 'qsa' && m.attention.parts.includes('qsa-next')) return 'qsa-next';
  return kind === 'sparse-gqa' ? 'csa' : kind;
}

// These config fields describe the attention branch, not the recurrent heads.
export function headScope(m: Model): string {
  const parts = m.attention.parts;
  if (parts.includes('qsa') || parts.includes('qsa-next')) return 'QSA ';
  if (parts.includes('kda')) return 'MLA ';
  if (parts.includes('gated-deltanet') || parts.includes('mamba')) return 'GQA ';
  return '';
}

const generic: Record<string, string> = {
  swa: '窗口掩码示意 · 不含全局分支',
  rmsnorm: '对照示意 · LayerNorm 与 RMSNorm',
  'qk-norm': '单位增益示意 · 非训练后参数',
  swiglu: '通用示意 · 门分支与值分支',
  nope: '层内示意 · 不代表全模型没有位置线索',
  yarn: '频率缩放示意 · 非实测上下文质量',
  gqa: '分组示意 · 图为 8 个查询头、2 组 KV',
  mqa: '共享示意 · 图将 K、V 分开画',
  mla: '存储示意 · 只画主缓存，不含索引',
  'gated-deltanet': '更新示意 · 单次写入的特例', kda: '更新示意 · 单次写入的特例',
  'attention-sink': '对照示意 · 真实首位置与虚拟分数',
  moe: '路由示意 · 图为 8 选 2',
  rope: '二维旋转示意 · 非完整头维度', mrope: '按轴示意 · 实际频率交错排列',
  'ngram-embedding': '查表示意 · 省略投影与卷积',
  mtp: '通用示意 · 画的是顺序式预测',
  'hyper-connections': 'mHC 示意 · 双随机约束的理想形式',
  residual: '通用示意 · 单路残差', vit: '图像分块示意 · 非实际网格',
};

export function cardScope(key: string, contrast: boolean, plate?: PlateId): string {
  if (plate === 'shared-kv') return '共享方式 · K、V 使用同一条记录';
  if (plate === 'interleaved-rope') return '部分旋转 · 每格代表一对维度';
  if (contrast) return key === 'mtp' ? '对照阅读 · 图为 V3 式 MTP，不是本模型的草稿结构' : '对照阅读 · 非已证实的模型组件';
  return variants[key]?.scope ?? generic[key] ?? '通用原理示意';
}
