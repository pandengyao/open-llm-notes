<script lang="ts">
  import { fade } from 'svelte/transition';
  import { t } from '../../lib/motion';
  // Quantization basics: a set of real weights; drag the bit width and change "how many values share one step size", and watch the grid coarsen, weights get rounded to 0, and this layer's output error grow.
  // Weights: Qwen3-0.6B-Base layer 12 mlp.down_proj (1024 × 3072), row 20, input channels 1608–1623.
  // Row 20 is the row whose 4-bit per-row output error is closest to the median over all 1024 rows; these 16 channels fall in the 12th group of 128 columns.
  // Quantization rule: symmetric narrow range, K = 2^(b−1) − 1, grid −K…K, step Δ = max|w| / K, round to the nearest grid point.
  // The “整个矩阵的输出误差” (whole-matrix output error) readout is computed over all 1024 × 3072 weights of this layer and 512 real input tokens as
  // ‖ŴX − WX‖ / ‖WX‖ (scripts/quantization/bits_ladder.py, the first 512 tokens of the WikiText-2 test set).
  const W = [0.009827, -0.012268, -0.035156, 0.000166, 0.005707, -0.006592, -0.009399, 0.022827, -0.012756, -0.002838, -0.048584, -0.01062, -0.008423, 0.097168, -0.010803, -0.01178];
  const BITS = [2, 3, 4, 8] as const;
  type Bits = (typeof BITS)[number];
  const grans = [
    { id: 'tensor', label: '整个矩阵共用一个步长', max: 0.4921875, who: '整个矩阵' },
    { id: 'row', label: '每行一个', max: 0.12060546875, who: '这一行（3072 个数）' },
    { id: 'g128', label: '每 128 个一组', max: 0.09716796875, who: '这一组（128 个数）' },
  ] as const;
  type Gran = (typeof grans)[number]['id'];
  const ERR: Record<Gran, Record<Bits, number>> = {
    tensor: { 2: 0.9915, 3: 0.9517, 4: 0.7598, 8: 0.0497 },
    row: { 2: 0.9485, 3: 0.4761, 4: 0.2106, 8: 0.0116 },
    g128: { 2: 0.7819, 3: 0.3019, 4: 0.1291, 8: 0.0071 },
  };

  let bi = $state(2); // default 4 bits
  let gi = $state(1); // default: one per row
  let bits = $derived(BITS[bi]);
  let gran = $derived(grans[gi]);
  let K = $derived(2 ** (bits - 1) - 1);
  let step = $derived(gran.max / K);
  let codes = $derived(W.map((w) => Math.max(-K, Math.min(K, Math.round(w / step)))));
  let Q = $derived(codes.map((c) => c * step));
  let zeros = $derived(codes.filter((c) => c === 0).length);
  let err = $derived(ERR[gran.id][bits]);

  // The y-axis is fixed at −0.11…0.17 so the scale doesn't change between settings: the max original value is 0.097; the max quantized value is 0.164 at per-tensor 3-bit (0.097 rounds to grid point 1),
  // and the min is −0.097 at g128 2-bit. Quantized values for all 12 combinations fall within this range, so no bar sticks out of the canvas.
  const TOP = 0.17, BOT = -0.11, H = 248, PAD = 14;
  const y = (v: number) => PAD + ((TOP - v) / (TOP - BOT)) * (H - 2 * PAD);
  // Grid lines: draw only those within the visible range; when too dense (spacing under 5px) draw none and explain it below the figure instead
  let levels = $derived.by(() => {
    const px = (step / (TOP - BOT)) * (H - 2 * PAD);
    if (px < 5) return { dense: true, ls: [] as number[] };
    const ls: number[] = [];
    for (let c = -K; c <= K; c++) if (c * step <= TOP && c * step >= BOT) ls.push(c);
    return { dense: false, ls };
  });
  const X0 = 46, COLW = 30, WIDTH = X0 + COLW * 16 + 10;
  const cx = (i: number) => X0 + COLW * i + COLW / 2;
  const fmt = (v: number) => (Math.abs(v) < 1e-9 ? '0' : v.toFixed(Math.abs(v) < 0.01 ? 4 : 3));
  let prev = $state('');
  function pickB(i: number) { if (i === bi) return; prev = `${BITS[bi]} 位 → ${BITS[i]} 位：`; bi = i; }
  function pickG(i: number) { if (i === gi) return; prev = `${grans[gi].label} → ${grans[i].label}：`; gi = i; }
</script>

<figure class="figure qg">
  <div class="figure-body">
    <div class="pick" role="radiogroup" aria-label="位宽">
      <span class="lab">位宽</span>
      {#each BITS as b, i}
        <button type="button" class="chip-btn" role="radio" aria-checked={bi === i} onclick={() => pickB(i)}>{b} 位<small>{2 * (2 ** (b - 1) - 1) + 1} 个格点</small></button>
      {/each}
    </div>
    <div class="tabs" role="radiogroup" aria-label="几个数共用一个步长">
      {#each grans as g, i}
        <button type="button" class="tab" role="radio" aria-checked={gi === i} onclick={() => pickG(i)}>{g.label}</button>
      {/each}
    </div>

    <svg viewBox="0 0 {WIDTH} {H + 22}" class="plot" role="img" aria-label="16 个权重量化前后的值，步长 {fmt(step)}，其中 {zeros} 个被取成 0">
      {#each levels.ls as c (c)}
        <line x1={X0} x2={WIDTH - 10} y1={y(c * step)} y2={y(c * step)} class="lv" class:zero={c === 0} in:fade={t(2)} />
        <text x={X0 - 6} y={y(c * step) + 3.5} class="lvl" in:fade={t(2)}>{c}</text>
      {/each}
      {#if levels.dense}<line x1={X0} x2={WIDTH - 10} y1={y(0)} y2={y(0)} class="lv zero" />{/if}
      {#each W as w, i}
        {@const q = Q[i]}
        {@const lost = codes[i] === 0 && Math.abs(w) > 0.002}
        <rect x={cx(i) - 9} width="18" y={Math.min(y(w), y(0))} height={Math.abs(y(w) - y(0))} rx="2" class="orig" />
        <rect x={cx(i) - 9} width="18" rx="2" class="qbar" style="y: {Math.min(y(q), y(0))}px; height: {Math.max(Math.abs(y(q) - y(0)), 0.01)}px" />
        <circle cx={cx(i)} cy={y(w)} r="2.6" class="dot" />
        {#if lost}<rect x={cx(i) - 9} y={y(0) - 3} width="18" height="6" rx="2" class="lostmark" in:fade={t(2)} />{/if}
      {/each}
      <text x={X0 - 6} y={PAD - 2} class="axl">编码</text>
      <text x={(X0 + WIDTH) / 2} y={H + 16} class="axl mid">16 个输入通道（第 1608–1623 个）</text>
    </svg>
    <p class="legend"><span class="sw o"></span>原来的权重（圆点是精确值）<span class="sw q"></span>量化后实际用的值 <span class="sw l"></span>本来不是 0、被取成了 0 <span class="dense" class:on={levels.dense} aria-hidden={!levels.dense}>格点太密，没有画出来</span></p>

    <div class="readout">
      <div class="stat">
        <span class="v num">{fmt(step)}</span>
        <span class="k">步长 Δ = max|w| ÷ {K}</span>
        <span class="k2">max|w| 取{gran.who}的最大值 {gran.max.toFixed(4)}</span>
      </div>
      <div class="stat">
        <span class="v num" class:bad={zeros >= 8}>{zeros}<small>/ 16</small></span>
        <span class="k">这 16 个里编码是 0 的</span>
        <span class="k2">红框：原来不是 0、被取成了 0，这一路输入在这一行里被关掉</span>
      </div>
      <div class="stat">
        <span class="v num" class:bad={err > 0.5}>{(err * 100).toFixed(err < 0.1 ? 1 : 0)}<small>%</small></span>
        <span class="k">整个矩阵的输出误差</span>
        <span class="k2">这一层全部权重、512 个真实输入，‖ŴX − WX‖ ÷ ‖WX‖</span>
      </div>
      {#key `${bi}-${gi}`}<p class="state" in:fade={t(2)}>{prev}{#if gran.id === 'tensor' && bits <= 4}整个矩阵最大的那个数（0.49）定了步长 {fmt(step)}，{zeros === 16 ? '这一组数全都比半个步长小，16 个全被取成 0。' : `这一组数大多比半个步长小，16 个里 ${zeros} 个被取成 0。`}{#if bits === 3}唯一留下的 0.097 被取到格点 0.164，反而大了七成。{/if}{:else if bits === 2}2 位按这里的对称规则只剩 −1、0、1 三个格点，绝大多数数落在 0 上。{:else if bits === 8}{2 * K + 1} 个格点已经很密，取整误差只有步长的一半以内，输出误差约 {(err * 100).toFixed(1)}%。{:else}步长由{gran.who}里最大的数决定；同一把尺子管的数越少，最大值越接近这组数本身，步长越细。{/if}</p>{/key}
    </div>
  </div>
  <figcaption class="caption">
    真实数据：Qwen3-0.6B-Base 第 12 层 mlp.down_proj 第 20 行的 16 个权重。量化规则是对称窄范围（格点 −K…K，K = 2<sup>b−1</sup> − 1，有一个编码不用），只演示取最近格点（RTN），不做任何补偿。左边的数字是整数编码，实际值是编码 × 步长。误差用 WikiText-2 测试集开头 512 个 token 在这一层的真实输入算，脚本 scripts/quantization/bits_ladder.py。
  </figcaption>
</figure>

<style>
  .pick { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0.4rem; }
  .pick .lab { font-size: 0.86rem; color: var(--soft); margin-right: 0.4rem; }
  .pick small { margin-left: 0.35rem; font-size: 0.72rem; opacity: 0.75; }
  .tabs { display: flex; justify-content: center; gap: 0.3rem; margin-top: 0.7rem; }
  .tab { font: inherit; font-size: 0.8rem; min-height: 30px; padding: 0 0.7rem; border: 1px solid var(--line); border-radius: var(--r-sm); background: none; color: var(--soft); cursor: pointer; transition: color var(--dur-1) var(--ease-out), background-color var(--dur-1) var(--ease-out), border-color var(--dur-1) var(--ease-out); }
  .tab:hover { color: var(--ink); background: var(--wash); }
  .tab[aria-checked='true'] { color: var(--ink); background: var(--wash); border-color: var(--soft); }

  .plot { display: block; width: 100%; max-width: 40rem; margin: 1rem auto 0; height: auto; overflow: visible; }
  .lv { stroke: var(--fig-line); stroke-width: 1; }
  .lv.zero { stroke: var(--fig-soft); }
  .lvl { font-size: 9.5px; fill: var(--fig-text); text-anchor: end; font-variant-numeric: tabular-nums; }
  .axl { font-size: 10px; fill: var(--fig-text); text-anchor: end; }
  .axl.mid { text-anchor: middle; }
  .orig { fill: var(--fig-fill); stroke: var(--fig-line); stroke-width: 1; }
  .qbar { fill: none; stroke: var(--fig-ink); stroke-width: 1.5; transition: y var(--dur-3) var(--ease-move), height var(--dur-3) var(--ease-move); }
  .dot { fill: var(--fig-soft); }
  .lostmark { fill: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); stroke: var(--c-bad); stroke-width: 1.5; }
  .legend { margin: 0.5rem 0 0; text-align: center; font-size: 0.76rem; color: var(--soft); display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 0.3rem 0.5rem; }
  .sw { display: inline-block; width: 12px; height: 10px; border-radius: 2px; vertical-align: -1px; margin-left: 0.5rem; }
  .sw.o { background: var(--fig-fill); border: 1px solid var(--fig-line); }
  .sw.q { border: 1.5px solid var(--fig-ink); }
  .sw.l { background: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); border: 1.5px solid var(--c-bad); }
  .dense { margin-left: 0.6rem; opacity: 0; transition: opacity var(--dur-2) var(--ease-out); }
  .dense.on { opacity: 1; }

  .readout { max-width: 44rem; margin: 1.25rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.25rem; color: var(--soft); letter-spacing: 0; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
