<script lang="ts">
  // Gated DeltaNet: write the same keys and values into a 4 × 4 state matrix S under two rules, step by step, and watch how old entries get modified.
  // Rules (rows of S are value dimensions, columns are key dimensions; read-out o = S k):
  // - Plain accumulation (linear attention): S ← S + v kᵀ
  // - Delta rule: S ← S + (v − S k) kᵀ, i.e. Eq. (10) of the GDN paper with α = 1 (no decay) and β = 1
  // Four steps: write A (k = e₁) → write B (k = e₂, orthogonal to A) → write C (cosine 0.6 with A) → overwrite with a new value under the same k_A.
  // Every step is computed live in the browser; scripts/gated-deltanet/delta_widgets.py checked the errors with the same numbers.
  // Drawing: k is drawn as orange and v as green signed mini-bars; cells of S are neutral gray, shade = absolute value, with the number written in the cell; cells changed in this step get an outline.
  // On the right, read back with each key: the gray bar is the read-out S k, the green box is the v this key should map to.
  type Vec = [number, number, number, number];
  const kA: Vec = [1, 0, 0, 0], kB: Vec = [0, 1, 0, 0], kC: Vec = [0.6, 0, 0.8, 0];
  const vA: Vec = [0.9, 0.3, -0.5, 0.2], vB: Vec = [-0.4, 0.8, 0.3, -0.6], vC: Vec = [0.6, -0.5, 0.1, 0.6], vA2: Vec = [0.2, 0.6, -0.6, 0.5];
  const seq: { name: 'A' | 'B' | 'C'; label: string; k: Vec; v: Vec }[] = [
    { name: 'A', label: 'A', k: kA, v: vA },
    { name: 'B', label: 'B', k: kB, v: vB },
    { name: 'C', label: 'C', k: kC, v: vC },
    { name: 'A', label: 'A′', k: kA, v: vA2 },
  ];
  const steps = ['写入 A', '写入 B', '写入 C', '改写 A'];

  let rule = $state<'sum' | 'delta'>('sum');
  let step = $state(0);

  const zero = (): number[][] => Array.from({ length: 4 }, () => [0, 0, 0, 0]);
  const mul = (S: number[][], k: number[]) => S.map((row) => row.reduce((s, x, j) => s + x * k[j], 0));
  function run(r: 'sum' | 'delta', upto: number) {
    let S = zero(), prev = zero();
    for (let t = 0; t <= upto; t++) {
      const { k, v } = seq[t];
      const pred = mul(S, k);
      const w = r === 'sum' ? v : v.map((x, i) => x - pred[i]);
      prev = S.map((row) => row.slice());
      S = S.map((row, i) => row.map((x, j) => x + w[i] * k[j]));
    }
    return { S, prev };
  }
  let res = $derived(run(rule, step));
  let S = $derived(res.S);
  let changed = $derived(S.map((row, i) => row.map((x, j) => Math.abs(x - res.prev[i][j]) > 1e-9)));
  // The value each name should map to now: A gets a new value at step 4
  let truth = $derived({ A: step >= 3 ? vA2 : vA, B: vB, C: vC } as Record<'A' | 'B' | 'C', Vec>);
  const keyOf = { A: kA, B: kB, C: kC } as const;
  const written = (n: 'A' | 'B' | 'C', s: number) => (n === 'A' ? true : n === 'B' ? s >= 1 : s >= 2);
  const norm = (v: number[]) => Math.hypot(...v);
  let reads = $derived((['A', 'B', 'C'] as const).map((n) => {
    const o = mul(S, keyOf[n]);
    const t = truth[n];
    return { n, on: written(n, step), o, t, err: norm(o.map((x, i) => x - t[i])) / norm(t) };
  }));
  const pct = (e: number) => `${Math.round(e * 100)}`;
  // Render k_A, v_C in the status sentence as italic with subscripts (only handles the hard-coded sentences in this file)
  const fmt = (s: string) => s.replace(/([kvS])_([A-C])(ᵀ?)/g, '<i>$1</i><sub>$2</sub>$3').replace(/ S /g, ' <i>S</i> ');

  const states: Record<'sum' | 'delta', string[]> = {
    sum: [
      'S 从全 0 开始。写入就是把 v_A k_Aᵀ 加进去：k_A 只有第 1 维是 1，v_A 整个落进第 1 列。用 k_A 读，S k_A 取出的正是第 1 列。',
      'k_B 和 k_A 正交，v_B 落进第 2 列，和第 1 列互不相干，A、B 都读得准。',
      'k_C 和 k_A 的余弦是 0.6，v_C k_Cᵀ 有一部分落进第 1 列：用 k_A 读会多出 0.6 × v_C。反过来用 k_C 读，也混进了 0.6 × v_A。',
      '同一个 key 再写一次，累加只会把新值叠在旧值上：用 k_A 读出的是旧值 + 新值 + 0.6 × v_C。累加没有“改写”这个动作。',
    ],
    delta: [
      'S 从全 0 开始，用 k_A 读出的预测是 0，预测错的部分就是整个 v_A，写进第 1 列。第一次写入和累加完全一样。',
      'k_B 下的预测也是 0（第 2 列是空的），写入整个 v_B。正交的 key 互不干扰。',
      '先用 k_C 读出 S 的预测（0.6 × v_A），只写入 v_C − 0.6 × v_A。写完用 k_C 读正好是 v_C；但改动沿着 k_C 也落进了第 1 列，A 被拉偏 0.6 ×（v_C − 0.6 × v_A）。',
      '再写 A：预测是被 C 拉偏过的第 1 列，只写入新值和它的差。这里 k_A 只有第 1 维非零、β = 1，所以第 1 列整列换成新值，A 读回来是准的；一般的 key 会同时改动好几列。这次改动又拉偏了和 k_A 不正交的 C。',
    ],
  };

  // layout
  const PIT = 11, BW = 8, BH = 15;           // mini-bars: pitch, width, unit height
  const ROW = (i: number) => 58 + i * 46;    // row centers of the write list
  const KX = 44, VX = 104;
  const RY = (i: number) => ROW(i);           // read-back rows line up with the write list
  // Two drawings. Wide: write list, matrix and read-back side by side (600 units, shown at 1–1.1×). Narrow, for
  // phones: write list and read-back side by side, the matrix below them (320 units, shown at about 0.82×); in the
  // wide drawing the cell values shrank to about 4 px there.
  type Geo = {
    cls: string; VW: number; VH: number;
    MX: number; MY: number; MC: number; cvDy: number; mHeadY: number; // matrix top-left corner, cell pitch
    RX: number;                                                        // read-back panel
    note: [number, number]; noteCls: string;
  };
  const WIDE: Geo = { cls: 'wide', VW: 600, VH: 244, MX: 192, MY: 34, MC: 37, cvDy: 19, mHeadY: 20, RX: 404, note: [84, 236], noteCls: 'note' };
  const NARROW: Geo = { cls: 'narrow', VW: 320, VH: 492, MX: 72, MY: 274, MC: 44, cvDy: 24.5, mHeadY: 260, RX: 166, note: [6, 236], noteCls: 'note start' };
  const bar = (x: number, base: number, val: number) => `transform: translate(${x}px, ${base}px) scaleY(${val})`;
</script>

{#snippet pic(g: Geo)}
  <svg viewBox="0 0 {g.VW} {g.VH}" class="pic {g.cls}" role="img" aria-label="{rule === 'sum' ? '直接累加' : 'delta 规则'}，第 {step + 1} 步：用 A、B、C 读回的误差分别是 {reads.map((r) => (r.on ? pct(r.err) + '%' : '未写入')).join('、')}">
    <!-- Write list: all four steps are always shown; steps not reached yet are faded -->
    <text x={KX + 2 * PIT - 1} y="20" class="var k-c">k</text>
    <text x={VX + 2 * PIT - 1} y="20" class="var v-c">v</text>
    <rect x="4" y="0" width="160" height="40" rx="6" class="band" style="transform: translateY({ROW(step) - 20}px)" />
    {#each seq as w, i}
      <g class="wrow" class:future={i > step}>
        <text x="22" y={ROW(i) + 4.5} class="name">{w.label}</text>
        <line x1={KX - 3} y1={ROW(i)} x2={KX + 4 * PIT} y2={ROW(i)} class="base" />
        <line x1={VX - 3} y1={ROW(i)} x2={VX + 4 * PIT} y2={ROW(i)} class="base" />
        {#each w.k as x, j}<rect x="0" y={-BH} width={BW} height={BH} class="kb" style={bar(KX + j * PIT, ROW(i), x)} />{/each}
        {#each w.v as x, j}<rect x="0" y={-BH} width={BW} height={BH} class="vb" style={bar(VX + j * PIT, ROW(i), x)} />{/each}
      </g>
    {/each}
    <text x={g.note[0]} y={g.note[1]} class={g.noteCls}>A 与 B 正交；A 与 C 的余弦是 0.6</text>

    <!-- State matrix S: rows are v dimensions, columns are k dimensions -->
    <text x={g.MX + 2 * g.MC} y={g.mHeadY} class="head">状态 S（v 维 × k 维）</text>
    {#each S as row, i}
      {#each row as x, j}
        <rect x={g.MX + j * g.MC} y={g.MY + i * g.MC} width={g.MC - 3} height={g.MC - 3} rx="3" class="cell" style="fill-opacity: {0.04 + Math.min(Math.abs(x), 1.5) / 1.5 * 0.5}" />
        <rect x={g.MX + j * g.MC - 0.5} y={g.MY + i * g.MC - 0.5} width={g.MC - 2} height={g.MC - 2} rx="3.5" class="hit" class:on={changed[i][j]} />
        <text x={g.MX + j * g.MC + (g.MC - 3) / 2} y={g.MY + i * g.MC + g.cvDy} class="cv num" class:zero={Math.abs(x) < 0.005}>{Math.abs(x) < 0.005 ? '0' : x.toFixed(2).replace('-', '−')}</text>
      {/each}
    {/each}
    {#each [1, 2, 3, 4] as c, j}<text x={g.MX + j * g.MC + (g.MC - 3) / 2} y={g.MY + 4 * g.MC + 12} class="ax">{c}</text>{/each}
    <text x={g.MX + 4 * g.MC + 4} y={g.MY + 4 * g.MC + 12} class="ax start">列</text>
    <g class="leg">
      <rect x={g.MX} y={g.MY + 4 * g.MC + 24} width="11" height="11" rx="2" class="hit on" />
      <text x={g.MX + 17} y={g.MY + 4 * g.MC + 33} class="note start">这一步改动过的格子</text>
    </g>

    <!-- read back with each key -->
    <text x={g.RX + 70} y="20" class="head">用 key 读回 S k</text>
    {#each reads as r, i}
      <g class="rrow" class:off={!r.on}>
        <text x={g.RX + 14} y={RY(i) + 4.5} class="name">{r.n}</text>
        <line x1={g.RX + 34} y1={RY(i)} x2={g.RX + 34 + 4 * PIT + 3} y2={RY(i)} class="base" />
        {#each r.o as x, j}<rect x="0" y={-BH} width={BW} height={BH} class="ob" style={bar(g.RX + 37 + j * PIT, RY(i), x)} />{/each}
        {#each r.t as x, j}<rect x="0" y={-BH} width={BW} height={BH} class="tb" style={bar(g.RX + 37 + j * PIT, RY(i), x)} />{/each}
        <text x={g.RX + 100} y={RY(i) + 4.5} class="err num" class:bad={r.err > 0.005}>{r.on ? `差 ${pct(r.err)}%` : '还没写'}</text>
      </g>
    {/each}
    <g class="leg">
      <rect x={g.RX + 34} y="182" width="9" height="11" rx="1" class="ob" />
      <text x={g.RX + 49} y="191" class="note start">读出的 S k</text>
      <rect x={g.RX + 34} y="200" width="9" height="11" rx="1" class="tb" />
      <text x={g.RX + 49} y="209" class="note start">该对应的 v</text>
    </g>
  </svg>
{/snippet}

<figure class="figure dw">
  <div class="figure-body">
    <div class="controls">
      <div class="modes" role="radiogroup" aria-label="写入规则">
        <button type="button" class="chip-btn" role="radio" aria-checked={rule === 'sum'} onclick={() => (rule = 'sum')}>直接累加（线性注意力）</button>
        <button type="button" class="chip-btn" role="radio" aria-checked={rule === 'delta'} onclick={() => (rule = 'delta')}>delta 规则</button>
      </div>
      <ol class="steps" aria-label="写到哪一步">
        {#each steps as label, s}
          <li><button type="button" class="step-btn" aria-pressed={step === s} onclick={() => (step = s)}>{label}</button></li>
        {/each}
      </ol>
    </div>

    {@render pic(WIDE)}
    {@render pic(NARROW)}

    <div class="readout">
      {#each reads as r}
        <div class="stat">
          <span class="v num" class:bad={r.on && r.err > 0.005}>{r.on ? pct(r.err) : '—'}<small>{r.on ? '%' : ''}</small></span>
          <span class="k">用 <i>k</i><sub>{r.n}</sub> 读回来差多少</span>
          <span class="k2">{r.on ? (r.err < 0.005 ? '读出的正是该对应的 v' : '‖S k − v‖ ÷ ‖v‖') : '这个 key 还没写入'}</span>
        </div>
      {/each}
      <p class="state">{@html fmt(states[rule][step])}</p>
      <div class="next-row"><button type="button" class="chip-btn next-btn" onclick={() => (step = step >= steps.length - 1 ? 0 : step + 1)}>{step >= steps.length - 1 ? '从头再来' : '下一步 →'}</button></div>
    </div>
  </div>
  <figcaption class="caption">
    示意：手工取的 4 维 key 和 value，key 都是单位向量。delta 规则取 β = 1、不衰减（α = 1）；真实模型的 β 在 0 到 1 之间，由当前词算出来，key 也是 128 维。“差多少”是读出值和该对应的 value 之差的长度，除以 value 的长度；100% 相当于什么都没读出来。两种规则的数都在浏览器里按公式现算。
  </figcaption>
</figure>

<style>
  .controls { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0.6rem 1.25rem; margin-bottom: 0.9rem; }
  .modes { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.35rem; }
  .modes .chip-btn { white-space: nowrap; }
  .steps { list-style: none; margin: 0; padding: 0 0 0 1.25rem; display: flex; align-items: center; gap: 0.15rem; border-left: 1px solid var(--line); }
  .steps li { display: flex; align-items: center; }
  .steps li + li::before { content: '→'; margin: 0 0.15rem; font-size: 0.72rem; color: var(--soft); }
  .step-btn { font: inherit; font-size: 0.8rem; min-height: 32px; padding: 0 0.55rem; border: 1px solid var(--line); border-radius: 8px; background: none; color: var(--text); cursor: pointer; white-space: nowrap; transition: background-color var(--dur-1) var(--ease-out), color var(--dur-1) var(--ease-out), transform var(--dur-1) var(--ease-out); }
  .step-btn:hover { color: var(--ink); background: var(--wash); }
  .step-btn:active { transform: scale(0.97); }
  .step-btn[aria-pressed='true'] { color: var(--ink); background: var(--wash); box-shadow: inset 0 0 0 1px var(--line); }

  .pic { display: block; width: 100%; max-width: 44rem; margin: 0 auto; height: auto; }
  .pic.narrow { display: none; }
  @container (max-width: 40rem) {
    .pic.wide { display: none; }
    .pic.narrow { display: block; max-width: 20rem; }
    .narrow .cv, .narrow .ax, .narrow .note, .narrow .head, .narrow .err { font-size: 12.5px; }
  }
  .var { font-family: 'KaTeX_Math', 'Times New Roman', serif; font-style: italic; font-size: 15px; text-anchor: middle; }
  .k-c { fill: var(--c-key-ink); } .v-c { fill: var(--c-value-ink); }
  .head { font-family: var(--font-ui); font-size: 12px; fill: var(--fig-text); text-anchor: middle; }
  .name { font-family: var(--font-ui); font-size: 13px; font-weight: 650; fill: var(--ink); text-anchor: middle; }
  .note { font-family: var(--font-ui); font-size: 11px; fill: var(--fig-text); text-anchor: middle; }
  .note.start { text-anchor: start; }
  .ax { font-family: var(--font-ui); font-size: 10.5px; fill: var(--fig-text); text-anchor: middle; }
  .ax.start { text-anchor: start; }
  .base { stroke: var(--fig-line); stroke-width: 1; }
  .band { fill: var(--fig-fill); transition: transform var(--dur-2) var(--ease-move); }
  .wrow, .rrow { transition: opacity var(--dur-2) var(--ease-out); }
  .wrow.future { opacity: 0.32; }
  .rrow.off { opacity: 0; }

  /* Signed mini-bars: when a bar's value changes it scales to the new value (dur-3, move easing) */
  .kb, .vb, .ob, .tb { transition: transform var(--dur-3) var(--ease-move); }
  .kb { fill: var(--c-key); fill-opacity: 0.85; }
  .vb { fill: var(--c-value); fill-opacity: 0.85; }
  .ob { fill: var(--fig-ink); fill-opacity: 0.55; }
  .tb { fill: none; stroke: var(--c-value); stroke-width: 1.4; vector-effect: non-scaling-stroke; }

  .cell { fill: var(--fig-ink); transition: fill-opacity var(--dur-2) var(--ease-out); }
  .hit { fill: none; stroke: var(--ink); stroke-width: 1.6; opacity: 0; transition: opacity var(--dur-2) var(--ease-out); }
  .hit.on { opacity: 1; }
  .cv { font-family: var(--font-ui); font-size: 10px; fill: var(--ink); text-anchor: middle; }
  .cv.zero { fill: var(--fig-text); opacity: 0.6; }
  .err { font-family: var(--font-ui); font-size: 12px; fill: var(--fig-text); }
  .err.bad { fill: var(--c-bad-ink); font-weight: 600; }

  .readout { max-width: 40rem; margin: 0.9rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.2rem; color: var(--soft); letter-spacing: 0; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  .state :global(i), .k i { font-family: 'KaTeX_Math', 'Times New Roman', serif; }
  .state :global(sub), .k sub { font-size: 0.72em; }
  .next-row { grid-column: 1 / -1; margin-top: 0.2rem; }
  .next-btn { min-width: 6.5rem; }
  @media (prefers-reduced-motion: reduce) {
    .kb, .vb, .ob, .tb, .band { transition: none; }
  }
  @container (max-width: 26rem) {
    .steps { flex-wrap: wrap; justify-content: center; border-left: 0; padding-left: 0; }
  }
</style>
