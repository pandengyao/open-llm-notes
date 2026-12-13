<script lang="ts">
  // The same KV cache memory and the same request queue: how many requests each of two allocation schemes can fit, and how much each wastes.
  // The data is illustrative: the final lengths of the 16 requests are hard-coded, matching scripts/paged-attention/waste.py.
  // - Reserve for the max: every request grabs a contiguous 2048-token region on arrival (the older approach described in §3.1 of the vLLM paper).
  // - Paging: allocate in blocks of size B; each request wastes only the unfilled part of its last block (§4.2).
  // Both are first-come-first-served: if the request at the head doesn't fit, the ones behind it don't get in either.
  const CAP = 8192;
  const MAXLEN = 2048;
  const LENS = [412, 1180, 95, 640, 268, 1530, 77, 903, 350, 1210, 188, 560, 720, 140, 455, 990];

  let mode: 'reserve' | 'paged' = $state('reserve');
  const sizes = [16, 64, 256];
  let B = $state(16);

  type Seg = { i: number; len: number; alloc: number; start: number };
  let plan = $derived.by(() => {
    const cost = (L: number) => (mode === 'reserve' ? MAXLEN : Math.ceil(L / B) * B);
    const segs: Seg[] = [];
    let used = 0;
    for (let i = 0; i < LENS.length; i++) {
      const c = cost(LENS[i]);
      if (used + c > CAP) break;
      segs.push({ i, len: LENS[i], alloc: c, start: used });
      used += c;
    }
    const tokens = segs.reduce((a, s) => a + s.len, 0);
    return { segs, used, tokens, waiting: LENS.slice(segs.length) };
  });
  let share = $derived(plan.tokens / plan.used);
  let wasted = $derived(plan.used - plan.tokens);

  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  const W = (x: number) => (x / CAP) * 100;
</script>

<figure class="figure pa">
  <div class="figure-body">
    <div class="controls">
      <div class="modes" role="radiogroup" aria-label="怎么给请求分配 KV cache">
        <button type="button" class="chip-btn" role="radio" aria-checked={mode === 'reserve'} onclick={() => (mode = 'reserve')}>按最长长度预留</button>
        <button type="button" class="chip-btn" role="radio" aria-checked={mode === 'paged'} onclick={() => (mode = 'paged')}>分页，用多少分多少</button>
      </div>
      <div class="sub" class:on={mode === 'paged'} aria-hidden={mode !== 'paged'}>
        <span class="sub-label">块大小</span>
        {#each sizes as s}
          <button type="button" class="size-btn" aria-pressed={B === s} tabindex={mode === 'paged' ? 0 : -1} onclick={() => (B = s)}>{s} 个 token</button>
        {/each}
      </div>
    </div>

    <div class="mem-label"><span>一张卡上留给 KV cache 的空间：{CAP.toLocaleString('en-US')} 个 token</span></div>
    <div class="mem" role="img" aria-label="显存被 {plan.segs.length} 条请求占用，真正存了 token 的占 {pct(share)}">
      {#each plan.segs as s (s.i + mode + B)}
        <div class="seg" style="left: {W(s.start)}%; width: {W(s.alloc)}%">
          <div class="fill" style="width: {(s.len / s.alloc) * 100}%"></div>
          {#if s.alloc - s.len > 0}<div class="waste" style="left: {(s.len / s.alloc) * 100}%; width: {((s.alloc - s.len) / s.alloc) * 100}%"></div>{/if}
          {#if W(s.alloc) > 4}<span class="seg-id">{s.i + 1}</span>{/if}
        </div>
      {/each}
    </div>
    <div class="legend" aria-hidden="true">
      <span><i class="sw fill-sw"></i>存了 token</span>
      <span><i class="sw waste-sw"></i>分配了但没用上</span>
      <span><i class="sw free-sw"></i>没分配</span>
    </div>

    <div class="queue">
      <span class="q-label">请求长度</span>
      <div class="q-items">
        {#each LENS as L, i}
          <span class="q" class:in={i < plan.segs.length}>{L}</span>
        {/each}
      </div>
      <span></span>
      <span class="q-note">淡掉的已经放进显存，实色的还在排队。数字是这条请求生成完时的 token 数。</span>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num">{plan.segs.length} 条</span>
        <span class="k">能同时放下的请求</span>
        <span class="k2">16 条排队，按先来先服务</span>
      </div>
      <div class="stat">
        <span class="v num" class:bad={share < 0.5}>{pct(share)}</span>
        <span class="k">已分配的显存里真正存了 token 的比例</span>
        <span class="k2">浪费 {wasted.toLocaleString('en-US')} 个 token 的空间</span>
      </div>
      <p class="state">
        {#if mode === 'reserve'}
          每条请求都按最长的 2048 个 token 占一整块。前 4 条实际只有 412、1180、95、640 个 token，剩下的空着，别的请求也用不了；第 5 条只能排队。
        {:else if B === 16}
          每条请求按 16 个 token 一块、用到多少分多少，只有最后一块可能没装满，每条最多浪费 15 个。同样的空间放下了 13 条。
        {:else}
          块大小 {B}：这 {plan.segs.length} 条请求的最后一块平均空出 {(wasted / plan.segs.length).toFixed(0)} 个 token 的位置（长度对块大小的余数若近似均匀，平均约半块）。块越大，浪费越多，能放下的请求越少；块越小，内核要按块表取的块越多。
        {/if}
      </p>
    </div>
  </div>

  <figcaption class="caption">
    示意数据：16 条请求生成完时的长度（提示 + 输出）是示意值，按这个长度算占用。真实系统并不知道最后会多长：分页做法随着生成一块块往上加，显存不够时暂停一部分请求；预留做法在生成途中，没写到的位置也被预留着。块大小默认 16 来自 vLLM 论文 §7.2。数值见 <code>scripts/paged-attention/waste.py</code>。
  </figcaption>
</figure>

<style>
  .controls { display: flex; flex-direction: column; align-items: center; gap: 0.6rem; margin-bottom: 1.3rem; }
  .modes { display: flex; gap: 0.4rem; }
  .sub { display: flex; align-items: center; gap: 0.3rem; opacity: 0; pointer-events: none; transition: opacity var(--dur-2) var(--ease-out); }
  .sub.on { opacity: 1; pointer-events: auto; }
  .sub-label { font-size: 0.8rem; color: var(--soft); margin-right: 0.2rem; }
  .size-btn { font: inherit; font-size: 0.8rem; min-height: 30px; padding: 0 0.55rem; border: 1px solid var(--line); border-radius: var(--r-sm); background: none; color: var(--text); cursor: pointer; transition: background-color var(--dur-1) var(--ease-out), color var(--dur-1) var(--ease-out), transform var(--dur-1) var(--ease-out); }
  .size-btn:active { transform: scale(0.97); }
  .size-btn:hover { color: var(--ink); background: var(--wash); }
  .size-btn[aria-pressed='true'] { color: var(--ink); background: var(--wash); border-color: var(--soft); }

  .mem-label { max-width: 44rem; margin: 0 auto 0.4rem; font-size: 0.78rem; color: var(--soft); }
  .mem { position: relative; max-width: 44rem; height: 3rem; margin: 0 auto; border-radius: var(--r-sm); background: var(--fig-fill); overflow: hidden; }
  .seg { position: absolute; top: 0; bottom: 0; border-right: 2px solid var(--surface); box-sizing: border-box; }
  .fill { position: absolute; left: 0; top: 0; bottom: 0; background: color-mix(in srgb, var(--fig-ink) 72%, var(--surface)); }
  .waste { position: absolute; top: 0; bottom: 0; background: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); box-shadow: inset 0 0 0 1.5px var(--c-bad); }
  .seg-id { position: absolute; left: 0.3rem; top: 0.2rem; font-size: 0.68rem; color: var(--surface); font-variant-numeric: tabular-nums; }

  .legend { max-width: 44rem; margin: 0.5rem auto 0; display: flex; gap: 1.2rem; font-size: 0.74rem; color: var(--soft); }
  .legend span { display: inline-flex; align-items: center; gap: 0.35rem; }
  .sw { width: 0.8rem; height: 0.8rem; border-radius: 2px; display: inline-block; }
  .fill-sw { background: color-mix(in srgb, var(--fig-ink) 72%, var(--surface)); }
  .waste-sw { background: color-mix(in srgb, var(--c-bad) 18%, var(--surface)); box-shadow: inset 0 0 0 1.5px var(--c-bad); }
  .free-sw { background: var(--fig-fill); }

  .queue { max-width: 44rem; margin: 1rem auto 0; display: grid; grid-template-columns: 4.5rem 1fr; gap: 0.6rem; align-items: start; }
  .q-label { font-size: 0.78rem; color: var(--soft); line-height: 1.6rem; }
  .q-items { display: flex; flex-wrap: wrap; gap: 0.3rem; }
  /* Requests already placed in memory keep their slot and fade out; the ones behind don't shift */
  .q { font-size: 0.74rem; font-variant-numeric: tabular-nums; min-width: 2.6rem; text-align: center; padding: 0.15rem 0.3rem; border: 1px solid var(--line); border-radius: 4px; color: var(--text); transition: opacity var(--dur-2) var(--ease-out); }
  .q.in { opacity: 0.18; }
  .q-note { font-size: 0.72rem; color: var(--soft); }

  .readout { max-width: 46rem; margin: 1.3rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
</style>
