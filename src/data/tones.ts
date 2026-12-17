// One palette for the directory, profile and interactive diagram. Color encodes
// context access, never vendor: ink for dense access, berry for selection,
// blue for compression, olive for recurrence. Window-only layers are half-height.
export const tone: Record<string, string> = {
  gqa: 'var(--fig-ink)',
  mla: 'var(--tone-latent)',
  dsa: 'var(--tone-sparse)',
  csa: 'var(--tone-compress)',
  'csa2-full': 'var(--tone-compress)',
  'csa2-reindex': 'var(--tone-reindex)',
  'csa2-reuse': 'var(--tone-reuse)',
  qsa: 'var(--tone-sparse)',
  hca: 'var(--tone-reuse)',
  swa: 'var(--tone-window)',
  'gated-deltanet': 'var(--tone-linear)',
  kda: 'var(--tone-linear)',
  // Mamba-2 belongs with linear attention (“fixed-size state, no KV”): same hue, one step lighter to separate it from Gated DeltaNet
  mamba: 'color-mix(in srgb, var(--tone-linear) 89%, var(--surface))',
  // MiniMax's block-sparse attention is the same kind as QSA (selects by block), so it gets the same color
  'block-sparse': 'var(--tone-sparse)',
  'sparse-gqa': 'var(--tone-compress)',
};

// Fixed order for the legend and counts: no-KV types first, then near-context-only, then compressed, and finally full-context. Within a class, darkest to lightest
export const kindOrder = ['gated-deltanet', 'kda', 'mamba', 'swa', 'csa2-full', 'csa2-reindex', 'csa2-reuse', 'csa', 'sparse-gqa', 'hca', 'dsa', 'qsa', 'block-sparse', 'mla', 'gqa'];
export const byKind = (a: string, b: string) => {
  const i = kindOrder.indexOf(a), j = kindOrder.indexOf(b);
  return (i < 0 ? 99 : i) - (j < 0 ? 99 : j);
};
