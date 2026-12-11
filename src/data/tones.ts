// Colors for each attention type on the layer strip. Types fall into three classes by how the layer handles prior context, one hue per class, with shades distinguishing types within a class:
// - No compression of past entries (GQA, MLA, DSA): neutral ink. MLA changes how entries are stored and DSA computes over only a selected subset, so both use lighter ink.
// - Compress distant context first, then attend (CSA, HCA): gray-blue.
// - Linear attention, which stores no KV, only a fixed-size state (Gated DeltaNet, KDA): olive. Not the residual purple, and not warm brown (too close in hue to the K orange).
// SWA cells are drawn half-height: it only sees a recent span, so it stands apart at a glance from layers that see all prior context.
// K orange and V green are off-limits here: in figures they are reserved for K and V.
// Shared by the home-page architecture diagram, the models overview and model pages.
export const tone: Record<string, string> = {
  gqa: 'var(--fig-ink)',
  mla: 'color-mix(in srgb, var(--fig-ink) 62%, var(--surface))',
  dsa: 'color-mix(in srgb, var(--fig-ink) 40%, var(--surface))',
  csa: 'var(--tone-compress)',
  'csa2-full': 'var(--tone-compress)',
  'csa2-reindex': 'color-mix(in srgb, var(--tone-compress) 60%, var(--surface))',
  'csa2-reuse': 'color-mix(in srgb, var(--tone-compress) 28%, var(--surface))',
  qsa: 'color-mix(in srgb, var(--fig-ink) 40%, var(--surface))',
  hca: 'color-mix(in srgb, var(--tone-compress) 50%, var(--surface))',
  swa: 'color-mix(in srgb, var(--fig-ink) 30%, var(--surface))',
  'gated-deltanet': 'var(--tone-linear)',
  // KDA and Gated DeltaNet are the same class and share a shade; one step lighter would have almost the same lightness as DSA's gray, which color-vision-deficient readers could not tell apart
  kda: 'var(--tone-linear)',
  // Mamba-2 belongs with linear attention (“fixed-size state, no KV”): same hue, one step lighter to separate it from Gated DeltaNet
  mamba: 'color-mix(in srgb, var(--tone-linear) 60%, var(--surface))',
  // MiniMax's block-sparse attention is the same kind as QSA (selects by block), so it gets the same color
  'block-sparse': 'color-mix(in srgb, var(--fig-ink) 40%, var(--surface))',
  // Step-5's global layers: compressed sparse attention on top of GQA, i.e. “compress, then select”, so gray-blue
  'sparse-gqa': 'var(--tone-compress)',
};

// The one-line description after each attention type in the legend
export const toneLabel: Record<string, string> = {
  gqa: '标准注意力',
  mla: '标准注意力，KV 压缩存',
  dsa: '每次只挑一部分前文',
  csa: '远处压缩 4 倍再挑',
  'csa2-full': '自己算 KV 和索引',
  'csa2-reindex': '借 KV，自己挑',
  'csa2-reuse': 'KV 和挑选都借',
  qsa: '按 4 个 token 一块挑，共 2048 个',
  swa: '只有滑动窗口',
  hca: '远处压缩 128 倍',
  'gated-deltanet': '线性注意力',
  kda: '线性注意力',
  mamba: '状态空间层，不存 KV',
  'block-sparse': '按 128 个 token 一块挑 16 块',
  'sparse-gqa': '全局层，压缩后挑一部分',
};

// Layer types that appear in the layer strip but have no component page of their own: display name and the component page they link to
export const kindAlias: Record<string, { name: string; page: string }> = {
  'csa2-full': { name: 'CSA2 Full', page: 'csa' },
  'csa2-reindex': { name: 'CSA2 Reindex', page: 'csa' },
  'csa2-reuse': { name: 'CSA2 Reuse', page: 'csa' },
  qsa: { name: 'QSA', page: 'dsa' },
  mamba: { name: 'Mamba-2', page: 'mamba' },
  'block-sparse': { name: '按块稀疏', page: 'dsa' },
  'sparse-gqa': { name: '压缩稀疏 GQA', page: 'csa' },
};

// Fixed order for the legend and counts: no-KV types first, then near-context-only, then compressed, and finally full-context. Within a class, darkest to lightest
export const kindOrder = ['gated-deltanet', 'kda', 'mamba', 'swa', 'csa2-full', 'csa2-reindex', 'csa2-reuse', 'csa', 'sparse-gqa', 'hca', 'dsa', 'qsa', 'block-sparse', 'mla', 'gqa'];
export const byKind = (a: string, b: string) => {
  const i = kindOrder.indexOf(a), j = kindOrder.indexOf(b);
  return (i < 0 ? 99 : i) - (j < 0 ? 99 : j);
};
