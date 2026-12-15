<script lang="ts">
  import { experimentReset } from '../../lib/experiment-reset';
  // Block table: a request's logical blocks are in order, but are stored in non-contiguous physical blocks in GPU memory.
  // The example is copied from Fig. 6 of the vLLM paper (§4.3): block size 4, a 7-token prompt, logical blocks 0 and 1 mapped to physical blocks 7 and 1;
  // prefill writes the KV of the 7 prompt tokens and predicts the first output token, fathers (fathers' KV is not in the cache yet at this point);
  // decode step 1 feeds fathers as input and its KV fills the last free slot of logical block 1; at step 2 logical block 1 is full, so physical block 3 is newly allocated.
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { pagedTableText } from '../../i18n/widgets/PagedTable';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/PagedTable.ts
  }
  let { locale = 'zh' }: Props = $props();
  const tx = pagedTableText(locale);
  const words = ['Four', 'score', 'and', 'seven', 'years', 'ago', 'our', 'fathers', 'brought'];
  const B = 4;
  const PHYS = 9;                     // draw 9 physical blocks (0–8)
  const map = [7, 1, 3];              // logical block → physical block (paper Fig. 6)
  const others = [0, 2, 5, 8];        // physical blocks held by other requests (illustrative)
  const steps = [
    { n: 7, ...tx.steps[0] },
    { n: 8, ...tx.steps[1] },
    { n: 9, ...tx.steps[2] },
  ];
  let step = $state(0);
  let n = $derived(steps[step].n);
  let nBlocks = $derived(Math.ceil(n / B));
  let updatedBlock = $derived(step === 0 ? -1 : Math.floor((n - 1) / B));
  const filled = (lb: number, nn: number) => Math.max(0, Math.min(B, nn - lb * B));

  function restoreDefaults() {
    step = 0;
  }
</script>

<figure use:experimentReset={restoreDefaults} class="figure pt">
  <div class="figure-body">
    <ol class="steps" aria-label={tx.stepsLabel}>
      {#each steps as s, i}
        <li><button type="button" class="step-btn" aria-pressed={step === i} onclick={() => (step = i)}>{s.label}</button></li>
      {/each}
    </ol>

    <p class="io">{tx.io(steps[step].io)}</p>

    <div class="cols">
      <div class="col">
        <p class="col-title">{tx.logical}</p>
        {#each [0, 1, 2] as lb}
          <div class="lrow" class:off={lb >= nBlocks} class:updated={lb === updatedBlock}>
            <span class="lid">{lb}</span>
            <div class="slots">
              {#each Array(B) as _, j}
                {@const t = lb * B + j}
                <span class="slot" class:used={t < n} class:fresh={t === n - 1 && step > 0}>{t < n ? words[t] : ''}</span>
              {/each}
            </div>
          </div>
        {/each}
      </div>

      <div class="col table-col">
        <p class="col-title">{tx.table}</p>
        <table>
          <thead><tr><th>{tx.cols[0]}</th><th>{tx.cols[1]}</th><th>{tx.cols[2]}</th></tr></thead>
          <tbody>
            {#each [0, 1, 2] as lb}
              <tr class:off={lb >= nBlocks} class:updated={lb === updatedBlock}>
                <td class="num">{lb}</td>
                <td class="num">{lb < nBlocks ? map[lb] : '—'}</td>
                <td class="num">{lb < nBlocks ? `${filled(lb, n)} / ${B}` : '—'}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>

      <div class="col">
        <p class="col-title">{tx.physical}</p>
        <div class="phys">
          {#each Array(PHYS) as _, p}
            {@const lb = map.indexOf(p)}
            {@const mine = lb >= 0 && lb < nBlocks}
            <div class="pblock" class:mine class:other={others.includes(p)} class:updated={mine && lb === updatedBlock}>
              <span class="pid">{p}</span>
              {#if mine}
                <span class="ptag">{tx.tag.mine(lb)}</span>
              {:else if others.includes(p)}
                <span class="ptag soft">{tx.tag.other}</span>
              {:else}
                <span class="ptag soft">{tx.tag.free}</span>
              {/if}
            </div>
          {/each}
        </div>
      </div>
    </div>

    <p class="mapping">{#if step === 0}{tx.mapping.first}{:else}{tx.mapping.write(updatedBlock, map[updatedBlock])}{/if}</p>
    <p class="state">{steps[step].note}</p>
  </div>
  <figcaption class="caption">
    {tx.caption}
  </figcaption>
</figure>

<style>
  .steps { list-style: none; display: flex; justify-content: center; gap: 0.3rem; padding: 0; margin: 0 0 1.3rem; }
  .step-btn { font: inherit; font-size: 0.82rem; min-height: 32px; padding: 0 0.75rem; border: 1px solid var(--line); border-radius: var(--r-sm); background: none; color: var(--text); cursor: pointer; transition: background-color var(--dur-1) var(--ease-out), color var(--dur-1) var(--ease-out), transform var(--dur-1) var(--ease-out); }
  .step-btn:active { transform: scale(0.97); }
  .step-btn:hover { color: var(--ink); background: var(--wash); }
  .step-btn[aria-pressed='true'] { color: var(--ink); background: var(--wash); border-color: var(--soft); }

  .io { margin: -0.4rem 0 1.1rem; text-align: center; font-size: 0.82rem; color: var(--soft); min-height: 1.5em; }

  .cols { display: grid; grid-template-columns: minmax(0, 1.45fr) 9rem minmax(0, 1fr); gap: 1.4rem; align-items: start; }
  .col-title { margin: 0 0 0.6rem; font-size: 0.74rem; color: var(--soft); }
  .lrow { display: grid; grid-template-columns: 1.2rem 1fr; gap: 0.4rem; align-items: center; margin-bottom: 0.4rem; transition: opacity var(--dur-2) var(--ease-out); }
  .lrow.off, tr.off { opacity: 0.25; }
  .lid { font-size: 0.75rem; color: var(--soft); font-variant-numeric: tabular-nums; }
  .slots { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3px; }
  .slot { height: 1.9rem; display: flex; align-items: center; justify-content: center; font-size: 0.74rem; border-radius: 3px; background: var(--fig-fill); color: var(--surface); transition: background-color var(--dur-2) var(--ease-out), box-shadow var(--dur-2) var(--ease-out); overflow: hidden; white-space: nowrap; }
  .slot.used { background: color-mix(in srgb, var(--fig-ink) 72%, var(--surface)); }
  .lrow.updated .slots { outline: 1px solid var(--fig-ink); outline-offset: 2px; border-radius: 3px; }
  .slot.fresh { box-shadow: inset 0 0 0 2px var(--fig-ink); background: var(--fig-ink); }

  table { width: 100%; border-collapse: collapse; font-size: 0.8rem; }
  th { white-space: nowrap; text-align: left; font-weight: 500; color: var(--soft); font-size: 0.72rem; padding: 0 0.3rem 0.3rem; }
  td { padding: 0 0.3rem; height: 2.3rem; white-space: nowrap; font-weight: 400; border-top: 1px solid var(--hair); color: var(--ink); font-variant-numeric: tabular-nums; }
  tr.updated { outline: 1px solid var(--fig-ink); outline-offset: -1px; }
  tr { transition: opacity var(--dur-2) var(--ease-out); }

  .phys { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; }
  .pblock { height: 2.6rem; border-radius: 4px; background: var(--fig-fill); display: flex; flex-direction: column; align-items: center; justify-content: center; transition: background-color var(--dur-2) var(--ease-out); }
  .pblock.other { background: color-mix(in srgb, var(--fig-ink) 18%, var(--surface)); }
  .pblock.mine { background: color-mix(in srgb, var(--fig-ink) 72%, var(--surface)); }
  .pblock.updated { outline: 1px solid var(--fig-ink); outline-offset: 1px; }
  .pid { font-size: 0.8rem; font-variant-numeric: tabular-nums; color: var(--soft); }
  .ptag { font-size: 0.66rem; color: var(--soft); }
  .pblock.mine .pid, .pblock.mine .ptag { color: var(--surface); }

  .mapping { margin: var(--space-3) 0 0; font-size: 0.78rem; color: var(--soft); }
  .state { margin: var(--space-2) 0 0; min-height: calc(1.7em * 3); font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  @container (max-width: 36rem) {
    .steps { flex-wrap: wrap; }
    .cols { grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr); gap: var(--space-4) 0.7rem; }
    .cols > .col:first-child { grid-column: 1 / -1; }
    .slots { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    .col-title { line-height: 1.4; }
    .ptag { text-align: center; }
  }
</style>
