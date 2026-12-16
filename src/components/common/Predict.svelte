<script lang="ts">
  // Guess first, then look: readers must pick an answer before the explanation is shown.
  // Actively predicting and then comparing sticks better than reading the answer outright, and it exposes the reader's prior wrong intuitions.
  import { tick } from 'svelte';
  import { t } from '../../i18n';
  import { reveal, appear } from '../../lib/motion';
  const s = t('zh');

  interface Props { prompt: string; options: string[]; answer: number; explain: string; anchor?: string }
  let { prompt, options, answer, explain, anchor }: Props = $props();
  let picked: number | null = $state(null);
  let revealed = $derived(picked !== null);
  // Edited questions can retain the original fragment even if their wording changes.
  const id = $derived(anchor ?? 'p-p' + Array.from(prompt).reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36));
  let box: HTMLElement | undefined = $state();
  let explanation: HTMLDivElement | undefined = $state();
  async function choose(index: number) {
    picked = index;
    await tick();
    explanation?.focus({ preventScroll: true });
  }
  // Guess again: collapse the explanation and return focus to the option just chosen
  function again() { const was = picked; picked = null; queueMicrotask(() => box?.querySelectorAll<HTMLButtonElement>('.options button')[was ?? 0]?.focus()); }
</script>

<section class="predict" aria-labelledby={id} bind:this={box}>
  <p class="mark">{s.predictPrompt}</p>
  <p class="prompt" {id}>{prompt}</p>
  <div class="options" style="--n: {options.length === 4 ? 2 : options.length}" role="radiogroup" aria-labelledby={id} data-radio-commit="explicit">
    {#each options as opt, i}
      <button
        type="button"
        role="radio"
        aria-checked={picked === i}
        class:right={revealed && i === answer}
        class:wrong={revealed && picked === i && i !== answer}
        class:dim={revealed && i !== answer && picked !== i}
        disabled={revealed}
        onclick={() => choose(i)}>
        <span class="key" aria-hidden="true">
          {#if revealed && i === answer}<svg class="mk" in:appear={{ d: 1 }} viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" /></svg>
          {:else if revealed && picked === i}<svg class="mk" in:appear={{ d: 1 }} viewBox="0 0 16 16"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" /></svg>
          {:else}<span class="letter">{String.fromCharCode(65 + i)}</span>{/if}
        </span>
        <span class="opt">{opt}</span>
        <!-- The tag always reserves its space and only fades in on reveal, so option text is never pushed into a new line wrap -->
        <span class="tag" class:ok={i === answer} class:on={revealed && (i === answer || picked === i)} aria-hidden={!(revealed && (i === answer || picked === i))}>{i === answer ? '正确答案' : '你的选择'}</span>
      </button>
    {/each}
  </div>
  {#if revealed}
    <div class="explain" tabindex="-1" bind:this={explanation} transition:reveal={{ d: 2 }}>
      <p><strong class:ok={picked === answer}>{picked === answer ? '猜对了。' : '和直觉不一样。'}</strong>{explain}</p>
      <button type="button" class="again" onclick={again}>{s.reset}</button>
    </div>
  {/if}
</section>

<style>
  .predict { margin: 2rem 0; padding: clamp(0.95rem, 3.3vw, 1.55rem); border-radius: var(--r-lg); background: var(--surface); border: 1px solid var(--line); container-type: inline-size; font-family: var(--font-ui); }
  .mark { margin: 0 0 0.4rem; font-size: var(--t-caption); font-weight: 650; letter-spacing: 0.04em; color: var(--accent); }
  .prompt { margin: 0 0 0.9rem; font-family: var(--font-serif); font-size: 1.12rem; line-height: 1.7; color: var(--ink); font-weight: 600; }
  .options { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 0.5rem; }
  .options button {
    display: grid; grid-template-columns: auto minmax(0, 1fr); grid-template-rows: minmax(1.6rem, auto) 1rem; align-items: center; gap: 0.2rem 0.65rem;
    width: 100%; min-height: 3.9rem; padding: 0.55rem 0.65rem;
    text-align: left; font: inherit; font-size: 0.98rem; color: var(--ink);
    background: var(--bg); border: 1px solid var(--line); border-radius: var(--r-sm);
    cursor: pointer; transition: border-color var(--dur-1) var(--ease-out), background-color var(--dur-2) var(--ease-out), opacity var(--dur-2) var(--ease-out), transform var(--dur-1) var(--ease-out);
  }
  .options button:hover:not(:disabled) { border-color: var(--accent); background: var(--accent-wash); }
  .options button:disabled { cursor: default; }
  .options button:active:not(:disabled) { transform: scale(0.98); }
  .key { flex: none; width: 1.6rem; height: 1.6rem; border-radius: 50%; display: grid; place-items: center; font-size: 0.78rem; font-weight: 650; color: var(--soft); background: var(--surface); border: 1px solid var(--line); transition: background-color var(--dur-2) var(--ease-out), border-color var(--dur-2) var(--ease-out), color var(--dur-2) var(--ease-out); }
  .mk { width: 0.85rem; height: 0.85rem; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .opt { overflow-wrap: anywhere; }
  .tag { grid-column: 2; white-space: nowrap; font-size: 0.72rem; color: var(--soft); opacity: 0; transition: opacity var(--dur-2) var(--ease-out); }
  .tag.on { opacity: 1; }
  .tag.ok { color: var(--ok); font-weight: 600; }
  .options button.right { border-color: var(--ok); }
  .options button.right .key { background: var(--ok); border-color: var(--ok); color: var(--surface); }
  .options button.wrong { border-color: var(--no); }
  .options button.wrong .key { background: var(--no); border-color: var(--no); color: var(--surface); }
  /* Unchosen options switch to the secondary text color: still legible, so readers can look back and compare after reading the explanation */
  .options button.dim { color: var(--soft); }
  .explain { margin-top: 1.25rem; }
  .explain p { margin: 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.85; color: var(--text); }
  .explain strong { color: var(--no); margin-right: 0.25rem; }
  .explain strong.ok { color: var(--ok); }
  .again { margin-top: 0.5rem; font: inherit; font-size: 0.82rem; color: var(--soft); background: none; border: none; padding: 0.4rem 0; cursor: pointer; }
  .again:hover { color: var(--ink); }
  @container (max-width: 35rem) {
    .options { grid-template-columns: minmax(0, 1fr); }
    .options button { grid-template-columns: auto minmax(0, 1fr) auto; grid-template-rows: auto; min-height: 3rem; }
    .tag { grid-column: 3; }
  }
</style>
