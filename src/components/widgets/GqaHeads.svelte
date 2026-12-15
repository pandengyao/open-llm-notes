<script lang="ts">
  import DiagramWindow from '../common/DiagramWindow.svelte';
  import { experimentReset } from '../../lib/experiment-reset';
  // GQA: Qwen3-0.6B with its 16 query heads fixed; drag the number of KV head groups (16 / 8 / 4 / 2 / 1) and watch how the cache and the bytes read during generation change.
  // Only one variable changes: the group count. Head count, layer count, head dimension and context length stay put.
  // Sources: config.json of Qwen/Qwen3-0.6B-Base (28 layers, 16 heads, 8 KV groups, head_dim 128) and the size of model.safetensors (1,192,135,096 bytes).
  // Per-token read time is estimated only as "weights + one full pass over the cache" divided by the H100 SXM's 3.35 TB/s; it is an illustrative value.
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { gqaHeadsText } from '../../i18n/widgets/GqaHeads';
  import Rich from '../common/Rich.svelte';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/GqaHeads.ts
  }
  let { locale = 'zh' }: Props = $props();
  const s = gqaHeadsText(locale);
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
    <div class="pick" role="radiogroup" aria-label={s.pickLabel}>
      <span class="lab">{s.pickLead}</span>
      {#each opts as o, i}
        <button type="button" class="chip-btn" role="radio" aria-checked={gi === i} onclick={() => pickG(i)}>{s.groups(o)}<small>{name(o)}</small></button>
      {/each}
    </div>
    <p class="why-opts">{s.why}</p>

    <DiagramWindow label={s.windowLabel}>
      <svg viewBox="0 0 580 160" class="heads" role="img" aria-label={s.aria(H, g, per)}>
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
        <text x="496" y={VY + 17} class="side">{s.vGroups(g)}</text>
        <text x="496" y={KY + 17} class="side">{s.kGroups(g)}</text>
        <text x="496" y={QY + 17} class="side">{s.qHeads(H)}</text>
        <text x="496" y={KY + 36} class="side soft">{s.cached}</text>
      </svg>
    </DiagramWindow>

    <div class="readout">
      <div class="stat">
        <span class="v num">{(cache / GiB).toFixed(cache / GiB < 1 ? 2 : 1)}<small>GiB</small></span>
        <span class="k">{s.stats.cache.k}</span>
        <span class="k2"><Rich parts={s.stats.cache.k2(g)} /></span>
      </div>
      <div class="stat">
        <span class="v num">{Math.round(share * 100)}<small>%</small></span>
        <span class="k">{s.stats.share.k}</span>
        <span class="k2"><Rich parts={s.stats.share.k2((cache / GiB).toFixed(2), ms.toFixed(1))} /></span>
      </div>
      <div class="stat">
        <span class="v num">{fit}<small>{s.fitUnit}</small></span>
        <span class="k">{s.stats.fit.k}</span>
        <span class="k2">{s.stats.fit.k2}</span>
      </div>
      <p class="state">
        {#if g === H}
          {s.states.mha}
        {:else if g === 1}
          {s.states.mqa}
        {:else}
          {s.states.gqa(prevG !== g ? prevG : null, g, per)}
        {/if}
      </p>
    </div>
  </div>
  <figcaption class="caption">
    <Rich parts={s.caption} />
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
  .k2 :global(b) { color: var(--ink); font-weight: 650; }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 2); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
