<script lang="ts">
  // How much of each model's parameters, and of each token's matrix multiplications, the output layer's "vocab × hidden size" matrix accounts for.
  // Vocab size, hidden size and tying come from config.json (vocab_size, hidden_size, tie_word_embeddings);
  // total and active parameters come from the README (for Qwen3-0.6B, counted tensor by tensor from the safetensors). Computation: scripts/lm-head/lm_head_share.py.
  // The “每个 token 的矩阵乘法” (matmul per token) readout is estimated as the number of weights each token is multiplied by: dense models = total params − the lookup-only input table; MoE = the README's active params.
  import { fade } from 'svelte/transition';
  import { t } from '../../lib/motion';
  type M = { id: string; name: string; vocab: number; d: number; tie: boolean; total: number; active?: number; src: string; note: string };
  const models: M[] = [
    { id: 'q06', name: 'Qwen3-0.6B', vocab: 151936, d: 1024, tie: true, total: 596049920, src: '总参数由 safetensors 逐个张量数出', note: '小模型：词表十五万，隐藏维度只有 1024，这张表就占了全部参数的四分之一多。再单独放一张输出层，参数要多出 26%，所以共用。' },
    { id: 'g31', name: 'Gemma 4 31B', vocab: 262144, d: 5376, tie: true, total: 30.7e9, src: 'README：30.7B，含约 550M 视觉编码器', note: '词表有 26 万，比 Qwen3 大得多，一张表 14 亿参数；在 31B 里只占不到 5%，它仍然共用。' },
    { id: 'q27', name: 'Qwen3.8-27B', vocab: 248320, d: 5120, tie: false, total: 27e9, src: 'README：27B，含视觉编码器', note: '规模和 Gemma 4 31B 相近，两张表各用各的，合计占 9.4%。同样大小的模型，共不共用两家选得不一样。' },
    { id: 'oss', name: 'gpt-oss-120b', vocab: 201088, d: 2880, tie: false, total: 117e9, active: 5.1e9, src: 'README：117B，每个 token 激活 5.1B', note: 'MoE：两张表只占总参数的 1%，可每个 token 只用 5.1B 参数，输出层每次都要整张乘一遍，占了其中约 11%。' },
    { id: 'dsv3', name: 'DeepSeek-V3', vocab: 129280, d: 7168, tie: false, total: 671e9, active: 36.6e9, src: 'README_WEIGHTS：671B，激活 36.6B（含 0.9B 输出层）', note: '两张表在 671B 里只占 0.28%，共用省下的不到 0.14%，不值得为它限制模型。' },
  ];
  let mi = $state(0);
  let m = $derived(models[mi]);
  let table = $derived(m.vocab * m.d);
  let paramShare = $derived(((m.tie ? 1 : 2) * table) / m.total);
  let headShare = $derived(table / (m.active ?? (m.tie ? m.total : m.total - table)));
  const yi = (x: number) => (x >= 1e8 ? `${(x / 1e8).toFixed(x >= 1e9 ? 1 : 2)} 亿` : `${(x / 1e4).toFixed(0)} 万`);
  const pct = (x: number) => (x < 0.01 ? (x * 100).toFixed(2) : (x * 100).toFixed(1));
  // bar width: at least 2px, otherwise 0.14% is invisible
  const w = (x: number) => `max(2px, ${x * 100}%)`;
</script>

<figure class="figure lmc">
  <div class="figure-body">
    <div class="modes" role="radiogroup" aria-label="选一个模型">
      {#each models as x, i}<button type="button" class="chip-btn" role="radio" aria-checked={mi === i} onclick={() => (mi = i)}>{x.name}</button>{/each}
    </div>

    <div class="bars">
      <div class="row">
        <span class="rl">全部参数</span>
        <span class="lane" role="img" aria-label="输入表和输出层占全部参数的 {pct(paramShare)}%">
          <span class="seg emb" style="width: {w(table / m.total)}"></span>
          <span class="seg head" class:shared={m.tie} style="width: {w(table / m.total)}"></span>
        </span>
        <span class="rv num">{pct(paramShare)}%</span>
      </div>
      <div class="legend">
        <span><i class="sw emb"></i>输入表</span>
        <span><i class="sw head"></i>输出层（各用一张）</span>
        <span><i class="sw shared"></i>输出层和输入表共用，这一段不占参数</span>
      </div>
      <div class="row">
        <span class="rl">每个 token 的矩阵乘法</span>
        <span class="lane" role="img" aria-label="输出层占每个 token 矩阵乘法的 {pct(headShare)}%">
          <span class="seg head solid" style="width: {w(headShare)}"></span>
        </span>
        <span class="rv num">{pct(headShare)}%</span>
      </div>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num">{yi(table)}</span>
        <span class="k">一张表的参数</span>
        <span class="k2">{m.vocab.toLocaleString('en-US')} 个 token × {m.d.toLocaleString('en-US')} 维</span>
      </div>
      <div class="stat">
        <span class="v">{m.tie ? '共用' : '各一张'}</span>
        <span class="k">输入表和输出层</span>
        <span class="k2">config 的 tie_<wbr>word_<wbr>embeddings 是 {m.tie ? 'true' : 'false'}</span>
      </div>
      <div class="stat">
        <span class="v num">{pct(headShare)}<small>%</small></span>
        <span class="k">输出层占每个 token 的乘法</span>
        <span class="k2">{m.active ? `按激活参数 ${m.active / 1e9}B 算` : m.tie ? '稠密模型，按全部参数算' : '稠密模型，按全部参数减去输入表算'}</span>
      </div>
      {#key mi}<p class="state" in:fade={t(2)}>{m.note}</p>{/key}
    </div>
  </div>
  <figcaption class="caption">
    词表、隐藏维度和是否共用取自各模型的 config.json；总参数和激活参数取自 README（{m.src}）。“每个 token 的矩阵乘法”按每个 token 乘过的权重个数估算，不算注意力打分和查表；共用时那张表在输出层被整张乘一遍，所以算进去。脚本：scripts/lm-head/lm_head_share.py。
  </figcaption>
</figure>

<style>
  .modes { display: flex; justify-content: center; gap: 0.4rem; flex-wrap: wrap; }
  .bars { max-width: 44rem; margin: 1.5rem auto 0; }
  .row { display: grid; grid-template-columns: 10rem 1fr 4rem; gap: 0.9rem; align-items: center; min-height: 2.2rem; }
  .rl { font-size: 0.84rem; color: var(--text); }
  .lane { position: relative; height: 18px; display: flex; background: var(--fig-fill); border-radius: 3px; overflow: hidden; }
  .seg { height: 100%; transition: width var(--dur-3) var(--ease-move), background-color var(--dur-2) var(--ease-out), box-shadow var(--dur-2) var(--ease-out); }
  .seg.emb { background: color-mix(in srgb, var(--fig-ink) 40%, var(--surface)); }
  .seg.head { background: var(--fig-ink); }
  .seg.head.shared { background: none; box-shadow: inset 0 0 0 1.5px var(--fig-soft); background-image: repeating-linear-gradient(135deg, transparent 0 4px, color-mix(in srgb, var(--fig-soft) 35%, transparent) 4px 5px); }
  .rv { font-size: 0.9rem; font-weight: 650; color: var(--ink); text-align: right; }
  .legend { display: flex; gap: 1.2rem; flex-wrap: wrap; margin: 0.3rem 0 0.8rem calc(10rem + 0.9rem); font-size: 0.72rem; color: var(--soft); }
  .legend span { display: inline-flex; align-items: center; gap: 0.35rem; }
  .sw { display: inline-block; width: 14px; height: 10px; border-radius: 2px; }
  .sw.emb { background: color-mix(in srgb, var(--fig-ink) 40%, var(--surface)); }
  .sw.head { background: var(--fig-ink); }
  .sw.shared { box-shadow: inset 0 0 0 1.5px var(--fig-soft); background-image: repeating-linear-gradient(135deg, transparent 0 3px, color-mix(in srgb, var(--fig-soft) 35%, transparent) 3px 4px); }
  /* Narrow figures: the fixed label column would leave the bars almost no width, so each label moves
     above its bar and the legend no longer indents to the bar column. */
  @container (max-width: 34rem) {
    .row { grid-template-columns: minmax(0, 1fr) 4rem; column-gap: 0.6rem; row-gap: 0.25rem; min-height: 0; margin-top: 0.5rem; }
    .rl { grid-column: 1 / -1; }
    .legend { margin-left: 0; gap: 0.3rem 1rem; }
  }

  .readout { max-width: 44rem; margin: 1.1rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.2rem; color: var(--soft); letter-spacing: 0; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 2); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
