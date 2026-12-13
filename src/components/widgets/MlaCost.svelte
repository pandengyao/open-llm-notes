<script lang="ts">
  import { experimentReset } from '../../lib/experiment-reset';
  // MLA: the same DeepSeek-V3 under three approaches, and what each pays in "how much is stored" and "compute per generation step". Only one variable changes: context length.
  // - MHA: every head stores its own K and V (the baseline, same measurement basis as src/data/kv.ts: 128 heads, 128 dims each for K and V, DeepSeek-V2 paper Table 1).
  // - Store only the compressed vector, expand every step: the cache is as small as MLA's, but every generation step must multiply each context token's c back out into K and V for all 128 heads.
  // - MLA (absorbed): the up-projection matrices are folded into the q side and the output side, so scoring and retrieval work directly on the 512-dim c (as in DeepSeek-V3's official inference/model.py).
  // Numbers come from the same formulas as scripts/mla/mla_numbers.py: cache is 61 layers, one sequence, BF16; multiply-adds are one layer, one generation step, counting only the context-dependent part
  // (plus the two extra small matmuls from absorption); the q projection and the output projection W^O are the same for all three approaches and are not counted.
  import { fmtBytes } from '../../data/kv';
  const L = 61, H = 128, DC = 512, DN = 128, DR = 64, DV = 128;
  const lens = [1, 16, 256, 1024, 4096, 16384, 65536, 131072];
  const lenLabel = (n: number) => (n >= 1024 ? `${n / 1024}K` : `${n}`);
  let li = $state(7);
  let T = $derived(lens[li]);
  let dragging = $state(false);

  type Row = { id: string; label: string; sub: string; perTok: number; step: (t: number) => number };
  const rows: Row[] = [
    { id: 'mha', label: 'MHA', sub: '每头各存 K、V', perTok: 2 * H * DN, step: (t) => t * H * (DN + DN) },
    { id: 'naive', label: '只存压缩向量', sub: '每步把前文展开成 K、V', perTok: DC + DR, step: (t) => t * DC * H * (DN + DV) + t * H * (DN + DR) + t * H * DV },
    { id: 'mla', label: 'MLA', sub: '展开矩阵并进 q 和输出', perTok: DC + DR, step: (t) => H * DN * DC + H * DC * DV + t * H * (DC + DR) + t * H * DC },
  ];
  let pick = $state('naive');
  let cur = $derived(rows.find((r) => r.id === pick)!);
  const cache = (r: Row, t: number) => L * r.perTok * t * 2;
  // Which term is this row's weak spot: more than 20× the smallest of the three rows
  let minCache = $derived(Math.min(...rows.map((r) => cache(r, T))));
  let minStep = $derived(Math.min(...rows.map((r) => r.step(T))));
  const badCache = (r: Row) => cache(r, T) > minCache * 20;
  const badStep = (r: Row) => r.step(T) > minStep * 20;

  // log scales: cache 1 KiB to 1 TiB; multiply-adds 10 thousand to 10 trillion
  const lxB = (b: number) => Math.max(0, Math.min(1, (Math.log2(b) - 10) / 30)) * 100;
  const lxN = (n: number) => Math.max(0, Math.min(1, (Math.log10(n) - 4) / 9)) * 100;
  const fmtN = (n: number) => n >= 1e12 ? `${(n / 1e12).toFixed(1)} 万亿` : n >= 1e8 ? `${(n / 1e8).toFixed(n >= 1e10 ? 0 : 1)} 亿` : n >= 1e4 ? `${(n / 1e4).toFixed(n >= 1e6 ? 0 : 1)} 万` : `${Math.round(n)}`;
  const fb = (b: number) => { const f = fmtBytes(b); return `${f.v} ${f.unit}`; };
  let ratioCache = $derived(cache(rows[0], T) / cache(rows[2], T));
  let naiveOverMla = $derived(rows[1].step(T) / rows[2].step(T));
  let mlaOverMha = $derived(rows[2].step(T) / rows[0].step(T));

  function restoreDefaults() {
    li = 7;
    pick = 'naive';
    dragging = false;
  }
</script>

<figure use:experimentReset={restoreDefaults} class="figure mla" class:dragging>
  <div class="figure-body">
    <div class="slider">
      <label class="lab" for="mla-len">前文长度</label>
      <div class="track-wrap">
        <input id="mla-len" type="range" min="0" max={lens.length - 1} step="1" bind:value={li} aria-valuetext="{T} 个 token"
          onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
        <div class="ticks" aria-hidden="true">
          {#each lens as v, i}<span class:on={i === li} style="left: {(i / (lens.length - 1)) * 100}%">{lenLabel(v)}</span>{/each}
        </div>
      </div>
      <output class="num" for="mla-len">{T.toLocaleString('en-US')}</output>
    </div>

    <div class="table" role="radiogroup" aria-label="三种做法">
      <div class="head" aria-hidden="true"><span></span><span>KV cache（一条序列，61 层）</span><span>生成一步的乘加（一层）</span></div>
      {#each rows as r (r.id)}
        <button type="button" class="row" role="radio" aria-checked={pick === r.id} onclick={() => (pick = r.id)}>
          <span class="rl"><span class="name">{r.label}</span><span class="sub">{r.sub}</span></span>
          <span class="cell">
            <span class="lane"><span class="bar" class:bad={badCache(r)} style="width: {lxB(cache(r, T))}%"></span></span>
            <span class="val num" class:bad-t={badCache(r)}>{fb(cache(r, T))}</span>
          </span>
          <span class="cell">
            <span class="lane"><span class="bar" class:bad={badStep(r)} style="width: {lxN(r.step(T))}%"></span></span>
            <span class="val num" class:bad-t={badStep(r)}>{fmtN(r.step(T))}</span>
          </span>
        </button>
      {/each}
      <div class="foot" aria-hidden="true"><span></span><span>对数刻度：1 KiB → 1 TiB</span><span>对数刻度：1 万 → 10 万亿</span></div>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num">1/{Math.round(ratioCache)}</span>
        <span class="k">MLA 的缓存是 MHA 的几分之一</span>
        <span class="k2">每层每 token 576 个数（512 + 64）对 32,768 个；和长度无关</span>
      </div>
      <div class="stat">
        <span class="v num">{naiveOverMla < 1.05 ? '≈ 1' : naiveOverMla.toFixed(0)}<small>倍</small></span>
        <span class="k">每步展开 / 吸收</span>
        <span class="k2">吸收多出两次小矩阵乘，和长度无关；展开每多一个 token 多算约 1,682 万次</span>
      </div>
      <div class="stat">
        <span class="v num">{mlaOverMha.toFixed(mlaOverMha < 10 ? 1 : 0)}<small>倍</small></span>
        <span class="k">吸收后的乘加 / MHA</span>
        <span class="k2">{T < 1024 ? '前文短时，主要开销是吸收多出的两次矩阵乘' : 'MLA 在 576 维上打分、512 维上取回，MHA 每头只有 128 维'}</span>
      </div>
      <p class="state">
        {#if pick === 'mha'}
          每个头各存一份 K、V：前文 {lenLabel(T)} 个 token 时缓存 {fb(cache(rows[0], T))}，是 MLA 的 {Math.round(ratioCache)} 倍。算得最少，但生成每一步都要把这么多字节从显存读一遍。
        {:else if pick === 'naive'}
          只存 576 个数，缓存和 MLA 一样小；可每生成一步都要把前文 {lenLabel(T)} 个 token 的压缩向量重新乘回 128 个头的 K、V，乘加是 MLA 的 {naiveOverMla < 1.05 ? '差不多' : `${naiveOverMla.toFixed(0)} 倍`}。省下显存的代价是大量重复计算。
        {:else}
          缓存还是 576 个数，计算不再随“展开”增长：q 先乘进展开 K 的矩阵，直接和 512 维的压缩向量打分；取回的加权和再乘展开 V 的矩阵。乘加次数是 MHA 的 {mlaOverMha.toFixed(1)} 倍，读的缓存却少到 1/{Math.round(ratioCache)}。
        {/if}
      </p>
    </div>
  </div>
  <figcaption class="caption">
    DeepSeek-V3 的维度（config.json：61 层，128 头，kv_lora_rank 512，qk_rope_head_dim 64，每头 q、k 的无位置部分 128 维、v 128 维）。MHA 是对照组，按 DeepSeek-V2 论文表 1 的口径每头 K、V 各 128 维，和 KV cache 计算器一致。缓存按 BF16（每个数 2 字节）、一条序列；乘加只数一层生成一步里和前文有关的部分，加上吸收多出来的两次矩阵乘，q 的投影和输出投影三种做法都一样，没算进去。算法照官方推理代码，脚本是 scripts/mla/mla_numbers.py。点一行看说明。
  </figcaption>
</figure>

<style>
  .slider { max-width: 40rem; margin: 0 auto; display: grid; grid-template-columns: auto 1fr 5rem; align-items: start; gap: 1rem; }
  .slider .lab, .slider output { line-height: 36px; }
  .lab { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  .slider output { font-size: 1.15rem; font-weight: 650; color: var(--ink); text-align: right; }
  .track-wrap { position: relative; padding-bottom: 1.4rem; }
  .track-wrap input { width: 100%; position: relative; z-index: 1; }
  .ticks { position: absolute; left: 9px; right: 9px; top: 34px; height: 1rem; }
  .ticks span { position: absolute; transform: translateX(-50%); font-size: 0.7rem; color: var(--soft); font-variant-numeric: tabular-nums; }
  .ticks span.on { color: var(--ink); }

  .table { max-width: 46rem; margin: 1.2rem auto 0; }
  .head, .row, .foot { display: grid; grid-template-columns: 11.5rem 1fr 1fr; gap: 1.2rem; padding: 0 0.5rem; align-items: center; }
  .head span, .foot span { font-size: 0.76rem; color: var(--soft); }
  .foot span { font-size: 0.7rem; margin-top: 0.3rem; }
  .row { width: 100%; min-height: 3.2rem; margin-top: 0.25rem; border: none; border-radius: var(--r-sm); background: none; font: inherit; text-align: left; cursor: pointer; color: inherit; transition: background-color var(--dur-1) var(--ease-out), box-shadow var(--dur-1) var(--ease-out); }
  .row:hover { background: var(--wash); }
  .row[aria-checked='true'] { box-shadow: inset 3px 0 0 var(--fig-ink), inset 0 0 0 1px var(--line); background: var(--wash); }
  .rl { display: flex; flex-direction: column; }
  .name { font-size: 0.9rem; color: var(--ink); }
  .sub { font-size: 0.74rem; color: var(--soft); }
  .cell { display: grid; grid-template-columns: 1fr 5.2rem; gap: 0.5rem; align-items: center; }
  .lane { position: relative; height: 14px; border-radius: 3px; background: var(--fig-fill); }
  .bar { position: absolute; left: 0; top: 0; height: 100%; border-radius: 3px; background: color-mix(in srgb, var(--fig-ink) 70%, var(--surface)); transition: width var(--dur-3) var(--ease-move), background-color var(--dur-2) var(--ease-out), box-shadow var(--dur-2) var(--ease-out); }
  .bar.bad { background: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); box-shadow: inset 0 0 0 1.5px var(--c-bad); }
  .mla.dragging .bar { transition-duration: 0ms; }
  .val { font-size: 0.82rem; color: var(--ink); text-align: right; white-space: nowrap; }
  .bad-t { color: var(--c-bad-ink); }

  .readout { max-width: 46rem; margin: 1.25rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.25rem; color: var(--soft); letter-spacing: 0; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  @container (max-width: 34rem) {
    .slider { grid-template-columns: minmax(0, 1fr) auto; row-gap: 0; }
    .track-wrap { grid-column: 1 / -1; grid-row: 2; }
    .slider output { grid-column: 2; grid-row: 1; }
    .ticks span:nth-child(even) { display: none; }
    .head, .row, .foot { grid-template-columns: minmax(4.9rem, 1fr) minmax(0, 1fr) minmax(0, 1fr); gap: 0.45rem; }
    .cell { grid-template-columns: minmax(0, 1fr); gap: 0.2rem; }
    .val { text-align: left; white-space: normal; }
  }
</style>
