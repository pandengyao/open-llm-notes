<script lang="ts">
  // How many tokens the draft guesses at once (γ): the more it guesses, the more a round can yield, but later guesses are more likely to be rejected and the draft time is wasted.
  // Formulas: Leviathan et al. 2022 (arXiv 2211.17192), Eq. (1) and Theorem 3.8, assuming per-position acceptance is independent with the same mean α.
  //   tokens per round E = (1 − α^(γ+1)) / (1 − α)
  //   speedup = E / (γc + 1), where c = time of one draft run / time of one target-model run
  // c is fixed at 0.05 for illustration. The main text of §3.3 says c was always below 0.05 in the experiments, but Table 4 in Appendix A.3, estimated with a profiler, gives c as
  // 0.02 for T5-small, 0.04 for T5-base, 0.11 for T5-large; the two places use inconsistent measurement bases. α takes the three measured values from the paper's Table 3. Values match accept_demo.py.
  const C = 0.05;
  const alphas = [
    { a: 0.53, label: '0.53', src: 'T5-XXL 摘要（CNNDM），草稿 T5-small，温度 1' },
    { a: 0.75, label: '0.75', src: 'T5-XXL 英译德，草稿 T5-small，argmax' },
    { a: 0.88, label: '0.88', src: '97M 的 GPT 式模型，草稿 6M，argmax' },
  ];
  let ai = $state(1);
  let g = $state(4);
  let dragging = $state(false);
  let alpha = $derived(alphas[ai].a);
  const E = (a: number, gg: number) => (1 - a ** (gg + 1)) / (1 - a);
  const S = (a: number, gg: number) => E(a, gg) / (gg * C + 1);
  const gs = Array.from({ length: 12 }, (_, i) => i + 1);
  let speeds = $derived(gs.map((gg) => S(alpha, gg)));
  let best = $derived(speeds.indexOf(Math.max(...speeds)) + 1);
  let e = $derived(E(alpha, g));
  let wasted = $derived(g - (e - 1)); // average wasted draft tokens per round: γ guessed, E − 1 accepted on average
  const YMAX = 5;
</script>

<figure class="figure sg">
  <div class="figure-body">
    <div class="controls">
      <div class="slider">
        <label class="lab" for="sg-g">草稿一次猜几个（γ）</label>
        <input id="sg-g" type="range" min="1" max="12" step="1" bind:value={g}
          onpointerdown={() => (dragging = true)} onpointerup={() => (dragging = false)}
          onkeydown={() => (dragging = true)} onkeyup={() => (dragging = false)} onblur={() => (dragging = false)}
          onpointercancel={() => (dragging = false)} onlostpointercapture={() => (dragging = false)} />
        <output class="num" for="sg-g">{g}</output>
      </div>
      <div class="sub">
        <span class="sub-label">每个草稿被收下的概率 α</span>
        {#each alphas as x, i}
          <button type="button" class="size-btn" aria-pressed={ai === i} onclick={() => (ai = i)}>{x.label}</button>
        {/each}
      </div>
      <p class="src">{alphas[ai].src}（论文表 3 实测）</p>
    </div>

    <div class="bars" class:dragging role="img" aria-label="γ 从 1 到 12 的估算加速比，当前 γ = {g} 时 {speeds[g - 1].toFixed(2)} 倍">
      {#each gs as gg, i}
        <div class="bcol">
          <div class="btrack">
            <div class="bar" class:on={gg === g} style="height: {(speeds[i] / YMAX) * 100}%"></div>
            <span class="bv num" class:on={gg === g} style="bottom: calc({(speeds[i] / YMAX) * 100}% + 2px)">{speeds[i].toFixed(1)}</span>
          </div>
          <span class="bx num" class:on={gg === g}>{gg}</span>
        </div>
      {/each}
    </div>
    <p class="axis-note">每根柱子：这个 γ 下估算的加速比（倍）；横轴是 γ</p>

    <div class="readout">
      <div class="stat">
        <span class="v num">{e.toFixed(2)} 个</span>
        <span class="k">大模型每跑一次，平均得到的 token</span>
        <span class="k2">最少 1 个（第一个就被拒，大模型补一个），最多 γ + 1 = {g + 1} 个</span>
      </div>
      <div class="stat">
        <span class="v num">{speeds[g - 1].toFixed(2)} 倍</span>
        <span class="k">估算的加速比</span>
        <span class="k2">平均每轮白猜 {wasted.toFixed(1)} 个草稿；这个 α 下 γ = {best} 最好</span>
      </div>
      <p class="state">
        {#if g < best}
          再多猜几个还有赚：后面的草稿被收下的概率还不算太低，多一个只多花 {C} 次大模型的时间。
        {:else if g === best}
          这是这个 α 下最好的 γ。再往上，第 {g + 1} 个草稿要前面 {g} 个全被收下才有用，概率只有 {(alpha ** g * 100).toFixed(0)}%，草稿的时间开始白花。
        {:else}
          猜多了：第 {g} 个草稿要前面 {g - 1} 个都被收下才用得上，概率只有 {(alpha ** (g - 1) * 100).toFixed(0)}%，大部分时候是白猜，加速比开始往下走。
        {/if}
      </p>
    </div>
  </div>
  <figcaption class="caption">
    按 Leviathan 等 2022（arXiv 2211.17192）式 (1) 和定理 3.8 计算：假设每个位置收下草稿的概率独立且都等于 α，大模型验证 γ + 1 个位置和跑一个位置一样快，草稿跑一次的时间是大模型的 c 倍，本图固定取 c = 0.05 作示意。实际的 c 依草稿模型而变：论文附录 A.3 表 4 估的是 T5-small 0.02、T5-base 0.04、T5-large 0.11（§3.3 正文写的“c 总小于 0.05”和这张表对不上）。这是理论估算，不是实测；三个 α 取自论文表 3。论文表 2 的实测在 TPU-v4、batch 1 上：英译德、T5-small 草稿、argmax、γ = 7 时快 3.4 倍。
  </figcaption>
</figure>

<style>
  .controls { max-width: 40rem; margin: 0 auto 1rem; display: flex; flex-direction: column; align-items: stretch; gap: 0.6rem; }
  .slider { display: grid; grid-template-columns: auto 1fr 2.5rem; align-items: center; gap: 1rem; }
  .lab { font-size: 0.9rem; color: var(--soft); white-space: nowrap; }
  .slider input { width: 100%; }
  .slider output { font-size: 1.15rem; font-weight: 650; color: var(--ink); text-align: right; }
  .sub { display: flex; align-items: center; justify-content: center; gap: 0.3rem; }
  .sub-label { font-size: 0.8rem; color: var(--soft); margin-right: 0.2rem; }
  .size-btn { font: inherit; font-size: 0.8rem; min-height: 30px; padding: 0 0.55rem; border: 1px solid var(--line); border-radius: var(--r-sm); background: none; color: var(--text); cursor: pointer; font-variant-numeric: tabular-nums; transition: background-color var(--dur-1) var(--ease-out), color var(--dur-1) var(--ease-out), transform var(--dur-1) var(--ease-out); }
  .size-btn:active { transform: scale(0.97); }
  .size-btn:hover { color: var(--ink); background: var(--wash); }
  .size-btn[aria-pressed='true'] { color: var(--ink); background: var(--wash); border-color: var(--soft); }
  .src { margin: 0; text-align: center; font-size: 0.74rem; color: var(--soft); min-height: 1.4em; }

  .bars { max-width: 36rem; margin: 0 auto; display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 0.4rem; }
  .bcol { display: flex; flex-direction: column; align-items: center; gap: 0.2rem; }
  .btrack { position: relative; width: 70%; height: 9rem; border-bottom: 1px solid var(--line); }
  .bar { position: absolute; left: 0; right: 0; bottom: 0; border-radius: 3px 3px 0 0; background: color-mix(in srgb, var(--fig-ink) 28%, var(--surface)); transition: height var(--dur-3) var(--ease-move), background-color var(--dur-2) var(--ease-out); }
  .bar.on { background: var(--fig-ink); }
  .sg .dragging .bar { transition-duration: 0ms; }
  .bv { position: absolute; left: 50%; transform: translateX(-50%); white-space: nowrap; transition: bottom var(--dur-3) var(--ease-move), color var(--dur-1) var(--ease-out); }
  .sg .dragging .bv { transition-duration: 0ms; }
  .bv, .bx { font-size: 0.7rem; color: var(--soft); transition: color var(--dur-1) var(--ease-out); }
  .bv.on, .bx.on { color: var(--ink); }
  .axis-note { margin: 0.4rem 0 0; text-align: center; font-size: 0.72rem; color: var(--soft); }

  .readout { max-width: 46rem; margin: 1.2rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 2); margin: 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
