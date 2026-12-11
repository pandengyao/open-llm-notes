<script lang="ts">
  import DiagramWindow from '../common/DiagramWindow.svelte';
  import { experimentReset } from '../../lib/experiment-reset';
  // GQA: Qwen3-0.6B with its 16 query heads fixed; drag the number of KV head groups (16 / 8 / 4 / 2 / 1) and watch how the cache and the bytes read during generation change.
  // Only one variable changes: the group count. Head count, layer count, head dimension and context length stay put.
  // Sources: config.json of Qwen/Qwen3-0.6B-Base (28 layers, 16 heads, 8 KV groups, head_dim 128) and the size of model.safetensors (1,192,135,096 bytes).
  // Per-token read time is estimated only as "weights + one full pass over the cache" divided by the H100 SXM's 3.35 TB/s; it is an illustrative value.
  const H = 16, L = 28, D = 128, T = 32768;
  const W = 1192135096;
  const BW = 3.35e12;
  const GPU = 80e9;
  const opts = [16, 8, 4, 2, 1];
  const name = (g: number) => (g === H ? 'MHA' : g === 1 ? 'MQA' : `GQA-${g}`);
  let gi = $state(1); // default 8 groups: what Qwen3-0.6B actually uses
  let g = $derived(opts[gi]);
  let per = $derived(H / g);
  let cache = $derived(L * g * D * 2 * T * 2);
  let read = $derived(cache + W);
  let share = $derived(cache / read);
  let fit = $derived(Math.floor(GPU / cache));
  let ms = $derived((read / BW) * 1e3);
  const GiB = 2 ** 30;

  // Figure: the 16 q heads in a row, g copies each of K and V; dashed lines mean "shared".
  // When the group count changes, K and V are always drawn as 16 copies, each moving to the center of its group (dur-3, move easing); copies in the same group stack and read as one;
  // the upper ends of the connecting lines follow. So halving the group count pulls two neighboring groups together into one; doubling it splits one group into two
  const X0 = 44, X1 = 470, qx = (i: number) => X0 + (i * (X1 - X0)) / (H - 1);
  let gx = $derived((k: number) => (qx(k * per) + qx(k * per + per - 1)) / 2);
  let slotX = $derived(Array.from({ length: H }, (_, i) => gx(Math.floor(i / per))));
  let prevG = $state(8);
  function pickG(i: number) { if (i === gi) return; prevG = g; gi = i; }
  const QY = 118, KY = 64, VY = 20, BH = 26, BWd = 16;

  function restoreDefaults() {
    gi = 1;
    prevG = 8;
  }
</script>

<figure use:experimentReset={restoreDefaults} class="figure gqa">
  <div class="figure-body">
    <div class="pick" role="radiogroup" aria-label="KV 头的组数">
      <span class="lab">分成几组</span>
      {#each opts as o, i}
        <button type="button" class="chip-btn" role="radio" aria-checked={gi === i} onclick={() => pickG(i)}>{o} 组<small>{name(o)}</small></button>
      {/each}
    </div>
    <p class="why-opts">16 个 query 头分成几组，每组共用一组 K、V，组数就是要存几组 K、V。头要平均分到每一组里，所以组数只能是 16 的约数。</p>

    <DiagramWindow label="query 头与 KV 组的共享关系图">
      <svg viewBox="0 0 580 160" class="heads" role="img" aria-label="{H} 个 query 头分成 {g} 组，每组 {per} 个头共用一组 K、V">
        <defs>
          <pattern id="gqa-hk" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="4" class="hk" /></pattern>
          <pattern id="gqa-hv" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="4" class="hv" /></pattern>
        </defs>
        <text x="22" y={VY + 17} class="var v-c">v</text>
        <text x="22" y={KY + 17} class="var k-c">k</text>
        <text x="22" y={QY + 17} class="var q-c">q</text>
        {#each Array(H) as _, i}
          <path d="M {qx(i)} {QY - 1} L {slotX[i]} {KY + BH + 1}" style="d: path('M {qx(i)} {QY - 1} L {slotX[i]} {KY + BH + 1}')" class="share" />
          <rect x={qx(i) - BWd / 2} y={QY} width={BWd} height={BH} rx="3" class="qbox" />
        {/each}
        {#each slotX as x, i}
          <!-- Only the first copy of each group is visible; the rest are stacked underneath, transparent, so a merge looks like several copies converging into one -->
          <g class="slot" class:lead={i % per === 0} style="transform: translateX({x}px)">
            <line x1="0" y1={KY - 1} x2="0" y2={VY + BH + 1} class="share" />
            <rect x={-BWd / 2} y={KY} width={BWd} height={BH} rx="3" class="kbox" />
            <rect x={-BWd / 2} y={KY} width={BWd} height={BH} rx="3" fill="url(#gqa-hk)" />
            <rect x={-BWd / 2} y={VY} width={BWd} height={BH} rx="3" class="vbox" />
            <rect x={-BWd / 2} y={VY} width={BWd} height={BH} rx="3" fill="url(#gqa-hv)" />
          </g>
        {/each}
        <text x="496" y={VY + 17} class="side">v：{g} 组</text>
        <text x="496" y={KY + 17} class="side">k：{g} 组</text>
        <text x="496" y={QY + 17} class="side">q：{H} 个头</text>
        <text x="496" y={KY + 36} class="side soft">斜线 = 缓存</text>
      </svg>
    </DiagramWindow>

    <div class="readout">
      <div class="stat">
        <span class="v num">{(cache / GiB).toFixed(cache / GiB < 1 ? 2 : 1)}<small>GiB</small></span>
        <span class="k">32K 上下文的 KV cache</span>
        <span class="k2">28 层 × <b>{g} 组</b> × 128 维 × K、V 两份 × 2 字节 × 32,768 个 token</span>
      </div>
      <div class="stat">
        <span class="v num">{Math.round(share * 100)}<small>%</small></span>
        <span class="k">每步要读的字节里缓存占多少</span>
        <span class="k2">缓存 <b>{(cache / GiB).toFixed(2)} GiB</b>，权重 1.11 GiB（1.19 GB，固定不变）；只生成一条序列时每个词约 {ms.toFixed(1)} ms（示意）</span>
      </div>
      <div class="stat">
        <span class="v num">{fit}<small>条</small></span>
        <span class="k">一张 80 GB 显卡放几条</span>
        <span class="k2">每条 32K 个 token；只放 KV cache，不放权重</span>
      </div>
      <p class="state">
        {#if g === H}
          每个头各存一组 K、V，这就是 MHA。缓存比 Qwen3-0.6B 实际用的 8 组大一倍，生成时读的字节里 86% 是缓存。
        {:else if g === 1}
          16 个头共用一组 K、V，这就是 MQA，缓存是 MHA 的 1/16。代价不在读数里：共用越多，每个头能用的 K、V 表示越少，实际影响要看训练和任务（见下文的表）。
        {:else}
          {prevG !== g ? `${prevG} 组 → ${g} 组：` : ''}每 {per} 个头共用一组 K、V，缓存是 MHA 的 1/{per}{g === 8 ? '，这是 Qwen3-0.6B 实际的设置' : ''}。组数每减半，缓存和要读的缓存字节都减半。
        {/if}
      </p>
    </div>
  </div>
  <figcaption class="caption">
    Qwen3-0.6B 的层数、query 头数、每头维度都不变，只改分几组。缓存按 BF16 算，按只生成一条序列算；权重固定按 1.19 GB 算（实际上 K、V 投影的参数也随组数变，16 组约 1.22 GiB，1 组约 1.01 GiB）；同时服务很多条时，权重只读一次，缓存的占比更高。“每个词约几 ms”只按把权重和整份缓存从显存读一遍、除以 H100 SXM 的 3.35 TB/s 估算，不是实测；这么小的模型，实际耗时常常被其他开销盖过。1 GiB = 2<sup>30</sup> 字节，80 GB = 80 × 10<sup>9</sup> 字节。这里只算存储：把训练好的模型减少组数，一般要继续训练才能用（下一节会看到为什么）。
  </figcaption>
</figure>

<style>
  .pick { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0.4rem; }
  .pick .lab { font-size: 0.86rem; color: var(--soft); margin-right: 0.4rem; }
  .pick small { margin-left: 0.35rem; font-size: 0.72rem; opacity: 0.75; }
  .why-opts { margin: 0.5rem 0 0; text-align: center; font-size: 0.78rem; color: var(--soft); }
  .heads { display: block; width: 100%; max-width: 38rem; margin: 1rem auto 0; height: auto; }
  .var { font-family: 'KaTeX_Math', 'Times New Roman', serif; font-style: italic; font-size: 15px; text-anchor: middle; }
  .k-c { fill: var(--c-key-ink); } .v-c { fill: var(--c-value-ink); } .q-c { fill: var(--c-query); }
  .qbox { fill: color-mix(in srgb, var(--c-query) 16%, var(--surface)); stroke: var(--c-query); stroke-width: 1; }
  .kbox { fill: var(--surface); stroke: var(--c-key); stroke-width: 1.25; }
  .vbox { fill: var(--surface); stroke: var(--c-value); stroke-width: 1.25; }
  .hk { stroke: var(--c-key); stroke-width: 1.1; stroke-opacity: 0.7; }
  .hv { stroke: var(--c-value); stroke-width: 1.1; stroke-opacity: 0.7; }
  .share { stroke: var(--fig-soft); stroke-width: 1; stroke-dasharray: 2 2.4; fill: none; transition: d var(--dur-3) var(--ease-move); }
  .slot { transition: transform var(--dur-3) var(--ease-move), opacity var(--dur-3) var(--ease-move); opacity: 0; }
  .slot.lead { opacity: 1; }
  .side { font-family: var(--font-ui); font-size: 12px; fill: var(--ink); font-weight: 600; }
  .side.soft { fill: var(--fig-text); font-weight: 400; font-size: 11.5px; }

  .readout { max-width: 44rem; margin: 1.25rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .v small { font-size: 0.95rem; font-weight: 600; margin-left: 0.25rem; color: var(--soft); letter-spacing: 0; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 3); }
  .k2 b { color: var(--ink); font-weight: 650; }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 2); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
