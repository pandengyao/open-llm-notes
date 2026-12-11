<script lang="ts">
  import DiagramWindow from '../common/DiagramWindow.svelte';
  import { experimentReset } from '../../lib/experiment-reset';
  import { appear } from '../../lib/motion';
  // KV cache: when generating token by token, what gets computed and what gets stored at each step.
  // Only one attention head in one layer is drawn. Rows are the tokens being computed (using their q), columns are the tokens being attended to (their k, v); causal attention leaves only the lower triangle.
  // Two modes:
  // - No cache: every step recomputes the whole sentence from scratch. The earlier rows and the earlier tokens' k and v are exactly the same as in the previous step (earlier tokens can't see later ones), so they are drawn as red-outlined redundant work.
  // - With cache: only the last row is computed. Earlier tokens' k and v are read from the cache (hatched); the earlier rows' q, scores and outputs were used only at the time, so they are drawn as dashed outlines, meaning not stored.
  // The whole figure uses only four styles: solid = newly computed this step, hatched = read from cache, dashed outline = used but not stored, red outline = repeats the previous step.
  // The sentence is split by Qwen3's tokenizer into 8 tokens (“了一” is one token); the first 4 are the prompt.
  const words = ['我', '昨天', '在', '书店', '买', '了一', '本', '小说'];
  const after = '。';
  const P = 4;
  const N = words.length;
  const steps = ['读提示词', ...words.slice(P).map((w) => `接上“${w}”`)];

  let step = $state(0);              // 0 = read the prompt; 1..4 = append 买, 了一, 本, 小说 in turn
  let cache = $state(false);
  let t = $derived(P + step);        // number of tokens processed up to this step
  const tri = (n: number) => (n * (n + 1)) / 2;
  const dotsAt = (s: number, c: boolean) => (s === 0 ? tri(P) : c ? P + s : tri(P + s));
  const newAt = (s: number, c: boolean) => (s === 0 ? P : c ? 1 : P + s); // how many q's this step computes (also how many k, v pairs)
  let dotsNow = $derived(dotsAt(step, cache));
  const sumAt = (c: boolean) => Array.from({ length: step + 1 }, (_, s) => dotsAt(s, c)).reduce((a, b) => a + b, 0);
  let dotsSum = $derived(sumAt(cache));
  let dotsSumOther = $derived(sumAt(!cache));
  let qNow = $derived(newAt(step, cache));
  let stored = $derived(cache ? t : 0);

  type RowState = 'now' | 'redo' | 'past' | 'future';
  let rows = $derived(Array.from({ length: N }, (_, i): RowState =>
    i >= t ? 'future' : step === 0 || i === t - 1 ? 'now' : cache ? 'past' : 'redo'));
  // State of this k, v column: newly computed this step / read from cache / recomputed / not yet present
  let cols = $derived(Array.from({ length: N }, (_, j) =>
    j >= t ? 'future' : step === 0 || j === t - 1 ? 'now' : cache ? 'cached' : 'redo'));

  // Layout: the k and v rows on top, merged into one box (with a cache, that box is the KV cache); below, rows = tokens being computed
  const X0 = 128, PIT = 36, CELL = 32;
  const KY = 34, VY = 62, RH = 24;
  const Y0 = 132;
  const cx = (j: number) => X0 + j * PIT;
  const cy = (i: number) => Y0 + i * PIT;
  const QX = 92, QW = 22, OX = 430, OW = 22;
  const H = Y0 + N * PIT + 4;
  $effect(() => {
    if (!import.meta.env.DEV) return;
    const q = new URLSearchParams(location.search).get('kv');
    if (q) { const [c, n] = q.split(','); cache = c === 'cache'; step = +n || 0; }
  });
  // bracket on the right: from the first row to the row just above the current one
  const by1 = Y0 + 2;
  let by2 = $derived(cy(Math.max(t - 2, 0)) + CELL - 2);
  let br = $derived(`M 492 ${by1} h 5 V ${by2} h -5`);
  let current = $derived(words[t - 1]);
  let next = $derived(t < N ? words[t] : after);
  let boxW = $derived(cx(t - 1) + CELL - cx(0) + 8);

  function restoreDefaults() {
    step = 0;
    cache = false;
  }
</script>

<figure use:experimentReset={restoreDefaults} class="figure kv">
  <div class="figure-body">
    <div class="controls">
      <div class="modes" role="radiogroup" aria-label="要不要缓存">
        <button type="button" class="chip-btn" role="radio" aria-checked={!cache} onclick={() => (cache = false)}>没有缓存</button>
        <button type="button" class="chip-btn" role="radio" aria-checked={cache} onclick={() => (cache = true)}>有缓存</button>
      </div>
      <ol class="steps" aria-label="生成到哪一步">
        {#each steps as label, s}
          <li><button type="button" class="step-btn" aria-pressed={step === s} onclick={() => (step = s)}>{label}</button></li>
        {/each}
      </ol>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num">{qNow}</span>
        <span class="k">这一步算的 q</span>
        <span class="k2">{step === 0 ? '提示词每个词一个' : cache ? '只有新词自己的' : `其中 ${t - 1} 个是重算`}</span>
      </div>
      <div class="stat">
        <span class="v num">{qNow}</span>
        <span class="k">这一步算的 k、v</span>
        <span class="k2">{step === 0 ? '提示词每个词一组' : cache ? `另外 ${t - 1} 组从缓存读` : `${t} 组都要算，其中 ${t - 1} 组是重算`}</span>
      </div>
      <div class="stat">
        <span class="v num">{dotsNow}</span>
        <span class="k">这一步的 q·k 打分</span>
        <span class="k2">{step === 0 ? `提示词的下三角，${dotsNow} 次` : `累计 ${dotsSum} 次；${cache ? '没有缓存' : '有缓存'}累计 ${dotsSumOther} 次`}</span>
      </div>
      <p class="state">
        {#if step === 0}
          先把提示词“我昨天在书店”一次读完：4 个词可以同时算，矩阵的 4 行都要算，最后一行的输出用来预测“买”。{cache ? '同时把这 4 组 k、v 存进缓存。' : '点“下一步”，看接上“买”以后会怎样。'}
        {:else if !cache}
          接上“{current}”以后，整句又从头算了一遍。前 {t - 1} 行和它们的 k、v <span class="bad-t">和上一步一模一样</span>：前面的词看不到后面的词，新词来了，它们的结果不会变。
        {:else}
          只算最后一行：“{current}”的 q 和 {t} 个 k 打分，按权重把 v 加起来。前面词的 k、v 从缓存里读；<span class="good-t">它们的 q 只在自己那一行用过一次</span>，以后没有哪一行会再用，所以不用存。
        {/if}
      </p>
      <div class="next-row"><button type="button" class="chip-btn next-btn" onclick={() => (step = step >= steps.length - 1 ? 0 : step + 1)}>{step >= steps.length - 1 ? '从头再来' : '下一步 →'}</button></div>
    </div>

    <DiagramWindow label="K、V 缓存和注意力打分矩阵">
      <svg viewBox="0 0 584 {H}" class="mat" role="img" aria-label="{steps[step]}，{cache ? '有缓存' : '没有缓存'}：这一步算了 {qNow} 个 q、{qNow} 组 k 和 v、{dotsNow} 次 q·k，缓存里有 {stored} 组">
        <defs>
          <pattern id="kv-hatch-k" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="4" class="hatch-k" /></pattern>
          <pattern id="kv-hatch-v" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="4" class="hatch-v" /></pattern>
          <marker id="kv-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M 0 0.5 L 7.5 4 L 0 7.5 Z" class="arrow-head" /></marker>
        </defs>

        <!-- columns: the tokens being attended to, with their k and v -->
        <text x="118" y="20" class="head end">被看的词</text>
        {#each words as w, j}
          <text x={cx(j) + CELL / 2} y="20" class="word" class:off={j >= t}>{w}</text>
        {/each}
        <text x="118" y={KY + 17} class="var k-c end">k</text>
        <text x="104" y={KY + 16} class="role end">和 q 比</text>
        <text x="118" y={VY + 17} class="var v-c end">v</text>
        <text x="104" y={VY + 16} class="role end">按权重相加</text>

        <!-- rows: the tokens being computed -->
        <text x="80" y={Y0 - 10} class="head end">正在算的词</text>
        <text x={QX + QW / 2} y={Y0 - 10} class="var q-c">q</text>
        <text x={cx(0)} y={Y0 - 10} class="head start">每格是一次 q·k 打分</text>
        <text x={OX + OW / 2} y={Y0 - 10} class="var">o</text>
        <text x={OX + OW + 8} y={Y0 - 10} class="head start">这一层的输出</text>

        <!-- k and v merged into one box: with a cache, it is the KV cache. The box widens with the number of tokens processed -->
        <rect x={cx(0) - 4} y={KY - 4} height={VY + RH - KY + 8} rx="6" class="kv-box" class:on={cache} style="width: {boxW}px" />
        <g class="swap" class:on={cache}>
          <text x="444" y={KY + 14} class="cache-t">KV cache</text>
          <text x="444" y={KY + 32} class="cache-s">{step === 0 ? `存入 ${P} 组` : `已有 ${t - 1} 组，新存 1 组`}</text>
        </g>
        <g class="swap" class:on={!cache}>
          <text x="444" y={KY + 14} class="cache-t soft">没有缓存</text>
          <text x="444" y={KY + 32} class="cache-s">每一步重算全部 k、v</text>
        </g>

        <!-- Every cell is always present; only its state changes. On a step or mode change, the same cell cross-fades from one style to another,
             and the newly appearing row and k, v pair fade in (dur-2). Nothing is redrawn wholesale, so the reader can tell which cells changed -->
        {#each cols as c, j}
          {@const x = cx(j)}
          <g class="col {c}">
            <rect {x} y={KY} width={CELL} height={RH} rx="3" class="kc {c}" />
            <rect {x} y={KY} width={CELL} height={RH} rx="3" fill="url(#kv-hatch-k)" class="hatch" />
            <rect {x} y={VY} width={CELL} height={RH} rx="3" class="vc {c}" />
            <rect {x} y={VY} width={CELL} height={RH} rx="3" fill="url(#kv-hatch-v)" class="hatch" />
          </g>
        {/each}

        <!-- Background of the current row: one block that slides to the new row -->
        <rect x={QX - 6} y="0" width={OX + OW - QX + 12} height={CELL + 4} rx="6" class="band" style="transform: translateY({cy(t - 1) - 2}px)" />

        <!-- each row: q → score against each k → weighted sum of v → output o -->
        {#each rows as r, i}
          {@const y = cy(i)}
          <text x="80" y={y + 21} class="word end" class:off={r === 'future'} class:cur={i === t - 1}>{words[i]}</text>
          <g class="row {r}">
            <rect x={QX} {y} width={QW} height={CELL} rx="3" class="q {r}" />
            {#each words as _, j}
              {#if j <= i}<rect x={cx(j)} {y} width={CELL} height={CELL} rx="3" class="cell {r}" />{/if}
            {/each}
            <rect x={OX} {y} width={OW} height={CELL} rx="3" class="o {r}" />
          </g>
        {/each}

        <!-- The last row's output passes through the later layers and becomes the next token: the whole group moves down with the current row -->
        <g class="follow" style="transform: translateY({cy(t - 1)}px)">
          <line x1={OX + OW + 6} y1="16" x2="526" y2="16" class="arrow" marker-end="url(#kv-arrow)" />
          <text x={OX + OW + 10} y="9" class="via">后面的层</text>
          <rect x="530" y="3" width="40" height="26" rx="5" class="tok" />
          {#key next}<text x="550" y="21" class="next" in:appear={{ d: 2 }}>{next}</text>{/key}
        </g>
        <text x={cx(N - 1) + CELL} y={cy(0) + 20} class="mask-t">右上角：看不到后面的词</text>

        <!-- Bracket on the right: encloses the earlier rows; its length follows the step -->
        <g class="swap" class:on={step > 0}>
          <path d={br} style="d: path('{br}')" class="bracket" class:soft={cache} />
          <g class="follow" style="transform: translateY({(by1 + by2) / 2}px)">
            <g class="swap" class:on={cache}>
              <text x="504" y="-3" class="side ink">前几步算过</text>
              <text x="504" y="14" class="side">用完不存</text>
            </g>
            <g class="swap" class:on={!cache}>
              <text x="504" y="-3" class="side bad">重复计算</text>
              <text x="504" y="14" class="side">和上一步一样</text>
            </g>
          </g>
        </g>
      </svg>
    </DiagramWindow>

    <ul class="legend" aria-hidden="true">
      <li><span class="sw sw-new"></span>实心：这一步新算</li>
      <li><span class="sw sw-cache"></span>斜线：从缓存读</li>
      <li><span class="sw sw-gone"></span>虚线框：用完不存</li>
      <li><span class="sw sw-redo"></span>红框：和上一步重复</li>
    </ul>

  </div>
  <figcaption class="caption">
    图里只画了一层里的一个注意力头。每一行是一个正在算的词：用它的 q 和前文每个词的 k 打分（一格一次），分数经 softmax 变成权重，再按权重把 v 加起来，得到这一层的输出 o，o 再送进后面的层。前面的词看不到后面的词，所以只有下三角。“了一”在 Qwen3 的分词里是一个 token。真实模型的每一层、每一组 KV 头都有这样一份 k、v，下面的计算器把它们加起来。
  </figcaption>
</figure>

<style>
  .controls { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0.6rem 1.25rem; margin-bottom: 1.1rem; }
  .modes { display: flex; gap: 0.35rem; }
  .steps { list-style: none; margin: 0; padding: 0 0 0 1.25rem; display: flex; align-items: center; gap: 0.15rem; border-left: 1px solid var(--line); }
  .steps li { display: flex; align-items: center; }
  .steps li + li::before { content: '→'; margin: 0 0.15rem; font-size: 0.72rem; color: var(--soft); }
  .next-row { grid-column: 1 / -1; margin-top: 0.4rem; }
  .next-btn { min-width: 6.5rem; }
  .step-btn { font: inherit; font-size: 0.8rem; min-height: 32px; padding: 0 0.55rem; border: 1px solid var(--line); border-radius: 8px; background: none; color: var(--text); cursor: pointer; white-space: nowrap; }
  .step-btn:hover { color: var(--ink); background: var(--wash); }
  /* Selection changes only the color and background, no bold: bold would shift the other buttons in the row */
  .step-btn[aria-pressed='true'] { color: var(--ink); background: var(--wash); box-shadow: inset 0 0 0 1px var(--line); }

  .mat { display: block; width: 100%; max-width: 36.5rem; margin: 1.1rem auto 0; height: auto; overflow: visible; }
  .word { font-family: var(--font-serif); font-size: 14px; fill: var(--ink); text-anchor: middle; transition: fill var(--dur-2) var(--ease-out); }
  .word.end { text-anchor: end; }
  .word.off { fill: var(--soft); }
  .word.cur { font-weight: 700; }
  .var { font-family: 'KaTeX_Math', 'Times New Roman', serif; font-style: italic; font-size: 15px; fill: var(--ink); text-anchor: middle; }
  .var.end { text-anchor: end; }
  .k-c { fill: var(--c-key-ink); } .v-c { fill: var(--c-value-ink); } .q-c { fill: var(--c-query); }
  .head { font-family: var(--font-ui); font-size: 12px; fill: var(--fig-text); }
  .head.start { text-anchor: start; }
  .head.end { text-anchor: end; }
  .role { font-family: var(--font-ui); font-size: 11.5px; fill: var(--fig-text); }
  .role.end { text-anchor: end; }
  .via { font-family: var(--font-ui); font-size: 11.5px; fill: var(--fig-text); }
  .mask-t { font-family: var(--font-ui); font-size: 12px; fill: var(--fig-text); text-anchor: end; }
  .kv-box { fill: none; stroke: var(--fig-soft); stroke-opacity: 0.6; stroke-dasharray: 3 3; }
  .kv-box.on { stroke: var(--fig-soft); stroke-dasharray: none; stroke-width: 1.2; }
  .cache-t { font-family: var(--font-ui); font-size: 12.5px; fill: var(--ink); font-weight: 650; }
  .cache-t.soft { fill: var(--fig-text); font-weight: 600; }
  .cache-s { font-family: var(--font-ui); font-size: 11.5px; fill: var(--fig-text); }

  /* The four cell styles. Color, opacity and stroke cross-fade over dur-2; rows and columns not yet present have opacity 0 and fade in when they appear */
  .col, .row { transition: opacity var(--dur-2) var(--ease-out); }
  .col.future, .row.future { opacity: 0; }
  .kc, .vc, .q, .cell, .o { transition: fill var(--dur-2) var(--ease-out), fill-opacity var(--dur-2) var(--ease-out), stroke var(--dur-2) var(--ease-out), stroke-opacity var(--dur-2) var(--ease-out); stroke-width: 1.2; stroke-opacity: 0; }
  .hatch { opacity: 0; transition: opacity var(--dur-2) var(--ease-out); }
  /* solid: newly computed this step */
  .kc.now { fill: var(--c-key); fill-opacity: 0.85; stroke: var(--c-key); }
  .vc.now { fill: var(--c-value); fill-opacity: 0.85; stroke: var(--c-value); }
  .q.now { fill: var(--c-query); fill-opacity: 0.85; stroke: var(--c-query); }
  .cell.now, .o.now { fill: var(--fig-ink); fill-opacity: 0.78; stroke: var(--fig-ink); }
  /* hatched: read from cache */
  .kc.cached { fill: var(--surface); fill-opacity: 1; stroke: var(--c-key); stroke-opacity: 1; }
  .vc.cached { fill: var(--surface); fill-opacity: 1; stroke: var(--c-value); stroke-opacity: 1; }
  .col.cached .hatch { opacity: 1; }
  .hatch-k { stroke: var(--c-key); stroke-width: 1.1; stroke-opacity: 0.7; }
  .hatch-v { stroke: var(--c-value); stroke-width: 1.1; stroke-opacity: 0.7; }
  /* dashed outline: used in earlier steps, not stored */
  .q.past { fill: var(--c-query); fill-opacity: 0; stroke: var(--c-query); stroke-opacity: 1; stroke-dasharray: 3 2.5; }
  .cell.past, .o.past { fill: var(--fig-ink); fill-opacity: 0; stroke: var(--fig-soft); stroke-opacity: 1; stroke-width: 1; stroke-dasharray: 2.5 2.5; }
  /* Red outline: repeats the previous step. Not solid, so it isn't confused with "newly computed"; color-blind readers can still tell it by the border */
  .kc.redo, .vc.redo, .q.redo, .cell.redo, .o.redo { fill: var(--c-bad); fill-opacity: 0.14; stroke: var(--c-bad); stroke-opacity: 1; stroke-width: 1.5; }

  .follow, .band { transition: transform var(--dur-2) var(--ease-move); }
  .kv-box { transition: width var(--dur-2) var(--ease-move), stroke-dasharray var(--dur-2) var(--ease-out); }
  .bracket { transition: d var(--dur-2) var(--ease-move), stroke var(--dur-2) var(--ease-out); }
  /* Two sets of text stacked in the same place, cross-fading on a mode change */
  .swap { opacity: 0; transition: opacity var(--dur-2) var(--ease-out); }
  .swap.on { opacity: 1; }
  .band { fill: var(--fig-fill); }
  .arrow { stroke: var(--fig-soft); stroke-width: 1.3; stroke-dasharray: 3 3; }
  .arrow-head { fill: var(--fig-soft); }
  .tok { fill: var(--surface); stroke: var(--fig-soft); stroke-width: 1.2; }
  .next { font-family: var(--font-serif); font-size: 15px; font-weight: 700; fill: var(--ink); text-anchor: middle; }
  .bracket { fill: none; stroke: var(--c-bad); stroke-width: 1.3; }
  .bracket.soft { stroke: var(--fig-soft); }
  .side { font-family: var(--font-ui); font-size: 12px; fill: var(--fig-text); }
  .side.ink { fill: var(--ink); font-weight: 600; }
  .side.bad { fill: var(--c-bad-ink); font-weight: 650; font-size: 12.5px; }



  .legend { list-style: none; margin: 0.9rem auto 0; padding: 0; display: flex; flex-wrap: wrap; justify-content: center; gap: 0.35rem 1.3rem; font-size: 0.78rem; color: var(--soft); }
  .legend li { display: inline-flex; align-items: center; gap: 0.4rem; }
  .sw { width: 12px; height: 12px; border-radius: 3px; box-sizing: border-box; }
  .sw-new { background: color-mix(in srgb, var(--fig-ink) 78%, var(--surface)); }
  .sw-cache { border: 1.2px solid var(--fig-ink); background: repeating-linear-gradient(45deg, color-mix(in srgb, var(--fig-ink) 60%, transparent) 0 1px, transparent 1px 3.5px); }
  .sw-gone { border: 1.2px dashed var(--fig-soft); }
  .sw-redo { background: color-mix(in srgb, var(--c-bad) 14%, var(--surface)); border: 1.5px solid var(--c-bad); }

  /* Three equal-width columns, captions may wrap: number positions don't shift with caption length */
  .readout { max-width: 40rem; margin: 0.2rem auto 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 1.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; line-height: 1.5; min-height: calc(1.5em * 2); }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 2); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  .bad-t { color: var(--c-bad-ink); }
  .good-t { color: var(--ink); font-weight: 600; }
  @container (max-width: 34rem) {
    .steps { flex-wrap: wrap; justify-content: center; border-left: 0; padding-left: 0; }
  }
</style>
