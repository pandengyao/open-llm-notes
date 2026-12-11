<script lang="ts">
  // What QK-Norm guards against: during training the norms of W_Q and W_K grow. The score is q·k, so if q and k each grow by a factor g with the weights, the score grows by g².
  // Without normalization: scores × g², and softmax quickly collapses onto one token.
  // QK-Norm: q and k each go through RMSNorm first; RMSNorm(g·x) = RMSNorm(x) (ignoring eps), so the scores don't depend on g and their scale is set only by the learnable γ.
  // The scores at g = 1 come from Qwen3-0.6B-Base layer 7, head 15 (1-indexed): the real scores of the current word “小说” (novel) against 8 tokens
  // (after q_norm, k_norm and RoPE, already divided by √128; scripts/qk-norm/qwen_qknorm_probe.py).
  // Assumes both approaches have the same scores at g = 1, isolating the effect of "the weights growing as a whole"; in real training the directions of q and k change too, which is not drawn here.
  import { rich } from '../../lib/rich';
  const words = ['我', '昨天', '在', '书店', '买', '了一', '本', '小说'];
  const base = [12.0, 10.2, 9.4, 11.7, 10.8, 10.0, 10.7, 10.0];
  const N = base.length;
  const stops = [1, 1.25, 1.5, 2, 3, 4, 6, 8];
  let step = $state(0);
  let g = $derived(stops[step]);
  let norm = $state(false);
  let dragging = $state(false);
  let mult = $derived(norm ? 1 : g * g);
  let scores = $derived(base.map((x) => x * mult));
  let probs = $derived.by(() => { const m = Math.max(...scores); const e = scores.map((x) => Math.exp(x - m)); const z = e.reduce((a, b) => a + b, 0); return e.map((x) => x / z); });
  let top = $derived(probs.indexOf(Math.max(...probs)));
  let maxP = $derived(probs[top]);
  let sensPct = $derived(Math.max(...probs.map((p) => p * (1 - p))) / 0.25);
  let gap = $derived(Math.max(...scores) - Math.min(...scores));
  let collapsed = $derived(sensPct < 0.1);
  let peaked = $derived(maxP > 0.9);
  const pct = (x: number) => (x * 100 < 0.1 && x > 0 ? '<0.1' : (x * 100).toFixed(1));
  const num = (x: number) => (Math.abs(x) >= 100 ? x.toFixed(0) : x.toFixed(1));
</script>

<figure class="figure qg" class:dragging>
  <div class="figure-body">
    <div class="controls">
      <div class="modes" role="radiogroup" aria-label="打分前要不要归一化">
        <button type="button" class="chip-btn" role="radio" aria-checked={!norm} onclick={() => (norm = false)}>{@html rich('不归一化，只除以 √d')}</button>
        <button type="button" class="chip-btn" role="radio" aria-checked={norm} onclick={() => (norm = true)}>{@html rich('QK-Norm，再除以 √d')}</button>
      </div>
      <div class="slider">
        <label class="lab" for="qg-g">W<sub>Q</sub>、W<sub>K</sub> 各放大</label>
        <div class="track-wrap">
          <input id="qg-g" type="range" min="0" max={stops.length - 1} step="1" bind:value={step} aria-valuetext="{g} 倍"
            onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)} onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)} onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
          <div class="ticks" aria-hidden="true">
            {#each stops as v, i}<span class:on={i === step} style="left: {(i / (stops.length - 1)) * 100}%">×{v}</span>{/each}
          </div>
        </div>
        <output class="num" for="qg-g">×{g}</output>
      </div>
    </div>

    <div class="chart" role="img" aria-label="“小说”对 8 个 token 的注意力权重，最大的是 {pct(maxP)}%">
      {#each probs as p, i}
        <div class="col">
          <div class="track">
            <span class="pct num" class:peak={i === top} style="bottom: calc({Math.max(p * 100, 0.8)}% + 6px)">{pct(p)}%</span>
            <div class="bar" class:peak={i === top} class:bad={collapsed && i === top} style="height: {Math.max(p * 100, 0.8)}%"></div>
          </div>
          <span class="word">{words[i]}</span>
          <span class="score num">{num(scores[i])}</span>
        </div>
      {/each}
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num">×{norm ? 1 : +(g * g).toFixed(2)}</span>
        <span class="k">分数被放大的倍数</span>
        <span class="k2">{norm ? 'RMSNorm 把 q、k 的尺度拉回去，和权重大小无关' : `q、k 各 ×${g}，点积 ×${g}² `}</span>
      </div>
      <div class="stat">
        <span class="v num" class:bad={collapsed}>{pct(maxP)}%</span>
        <span class="k">最大的权重</span>
        <span class="k2">最高分和最低分差 {num(gap)}</span>
      </div>
      <div class="stat">
        <span class="v num" class:bad={collapsed}>{(sensPct * 100).toFixed(sensPct < 0.1 ? 1 : 0)}%</span>
        <span class="k">权重对分数的敏感度</span>
        <span class="k2">定义同缩放点积那一页；10% 以下算饱和</span>
      </div>
      <p class="state" class:bad={collapsed}>
        {#if g === 1}
          这是 Qwen3-0.6B 一个头的真实分数，权重分散在几个词上。往右拖：训练中投影权重变大时会怎样。
        {:else if !norm && (collapsed || peaked)}
          权重只放大了 {g} 倍，分数就放大了 {+(g * g).toFixed(2)} 倍，{pct(maxP)}% 的注意力给了“{words[top]}”，{collapsed ? 'softmax 已经饱和' : 'softmax 接近饱和'}。除以 {@html rich('√d')} 是固定的常数，挡不住这种增长。
        {:else if !norm}
          分数随权重的平方变大，差距从 {num(gap / mult)} 拉到 {num(gap)}，权重开始集中到“{words[top]}”上。
        {:else}
          权重放大了 {g} 倍，分数一点没变：RMSNorm 只看 q、k 各分量的相对大小。分数的尺度改由逐维的 γ 决定。
        {/if}
      </p>
    </div>
  </div>
  <figcaption class="caption">
    放大前（×1）的分数是 Qwen3-0.6B-Base 第 7 层第 15 个头里，“小说”对这句话 8 个 token 的真实分数（QK-Norm、RoPE 之后，已除以 {@html rich('√128')}）。拖动时假设只有 W<sub>Q</sub>、W<sub>K</sub> 整体变大，方向不变，这是示意；两种做法在 ×1 时取相同的分数，只为对比放大以后的差别。
  </figcaption>
</figure>

<style>
  .controls { max-width: 40rem; margin: 0 auto; display: flex; flex-direction: column; align-items: center; gap: 0.9rem; }
  .modes { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.4rem; }
  .slider { width: 100%; display: grid; grid-template-columns: auto 1fr 3.5rem; align-items: start; gap: 1rem; }
  .slider .lab, .slider output { line-height: 36px; }
  .lab { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  .slider output { font-size: 1.15rem; font-weight: 650; color: var(--ink); text-align: right; }
  .track-wrap { position: relative; padding-bottom: 1.4rem; }
  .track-wrap input { width: 100%; position: relative; z-index: 1; }
  .ticks { position: absolute; left: 9px; right: 9px; top: 34px; height: 1rem; }
  .ticks span { position: absolute; transform: translateX(-50%); font-size: 0.7rem; color: var(--soft); font-variant-numeric: tabular-nums; }
  .ticks span.on { color: var(--ink); }

  .chart { display: grid; grid-template-columns: repeat(8, 1fr); gap: 1rem; max-width: 46rem; margin: 0.5rem auto 0; }
  .col { display: flex; flex-direction: column; align-items: center; min-width: 0; }
  .track { position: relative; width: 100%; height: 10rem; display: flex; align-items: flex-end; margin-top: 1.3rem; }
  .pct { position: absolute; left: 0; right: 0; text-align: center; font-size: 0.78rem; color: var(--soft); transition: color var(--dur-2) var(--ease-out), bottom var(--dur-3) var(--ease-move); }
  .pct.peak { color: var(--ink); }
  .bar { width: 100%; background: color-mix(in srgb, var(--fig-ink) 22%, var(--surface)); border-radius: 6px 6px 2px 2px; transition: height var(--dur-3) var(--ease-move), background-color var(--dur-2) var(--ease-out), box-shadow var(--dur-2) var(--ease-out); }
  .bar.peak { background: var(--fig-ink); }
  :global([data-theme='dark']) .bar.peak { background: color-mix(in srgb, var(--fig-ink) 78%, var(--surface)); }
  .bar.bad { background: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); box-shadow: inset 0 0 0 1.5px var(--c-bad); }
  .qg.dragging .bar, .qg.dragging .pct { transition-duration: 0ms; }
  .word { font-family: var(--font-serif); font-size: 1.05rem; color: var(--ink); margin-top: 0.7rem; white-space: nowrap; }
  .score { font-size: 0.74rem; color: var(--soft); margin-top: 0.1rem; }

  .readout { max-width: 46rem; margin: 1.25rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 2rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; min-height: calc(1.5em * 2); line-height: 1.5; }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 2); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  .state.bad { color: var(--c-bad-ink); }
</style>
