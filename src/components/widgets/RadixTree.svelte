<script lang="ts">
  // Prefix tree (radix tree): requests arrive one after another; see how long each one's hit is and how the tree grows, splits and evicts.
  // Values match scripts/radix-attention/radix_demo.py; token lengths are illustrative.
  // A radix tree stores a whole run of tokens on each edge: an unbranched chain is merged into one node, and a node is split when a new request shares only part of it.
  // Words come from the locale resources; the page passes the locale.
  import type { Locale } from '../../i18n';
  import { radixTreeText } from '../../i18n/widgets/RadixTree';
  interface Props {
    locale?: Locale; // page language, which picks the text in src/i18n/widgets/RadixTree.ts
  }
  let { locale = 'zh' }: Props = $props();
  const tx = radixTreeText(locale);
  type St = 'hit' | 'new' | 'idle' | 'evict';
  type N = { id: string; label: string; len: number; d: number; y: number; p: string; st: St; w?: number };
  type Step = { tab: string; req: { name: string; len: number; hit: boolean }[]; nodes: N[]; note: string };

  const L = { sys: 1200, A: 3000, B: 2500, q1: 40, a1: 300, f: 30, q2: 35, q3: 50, s2: 900, q4: 20 };
  const late = (st: Partial<Record<string, St>>) => (id: string) => st[id] ?? 'idle';

  // From step 3 on, the same set of positions is used; later steps only fade in new nodes and never move old ones
  const pos: Record<string, [number, number]> = { sys: [1, 80], docA: [2, 48], qa1: [3, 22], f: [4, 22], q2: [3, 74], b3: [2, 132], s2: [1, 182] };
  function full(st: Partial<Record<string, St>>, withF: boolean, withS2: boolean): N[] {
    const s = late(st);
    const ns: N[] = [
      { id: 'sys', label: tx.parts.sys, len: L.sys, d: pos.sys[0], y: pos.sys[1], p: 'root', st: s('sys') },
      { id: 'docA', label: tx.parts.docA, len: L.A, d: pos.docA[0], y: pos.docA[1], p: 'sys', st: s('docA') },
      { id: 'qa1', label: tx.nodes.qa1, len: L.q1 + L.a1, d: pos.qa1[0], y: pos.qa1[1], p: 'docA', st: s('qa1') },
      { id: 'q2', label: tx.parts.q2, len: L.q2, d: pos.q2[0], y: pos.q2[1], p: 'docA', st: s('q2') },
      { id: 'b3', label: tx.nodes.b3, len: L.B + L.q3, d: pos.b3[0], y: pos.b3[1], p: 'sys', st: s('b3') },
    ];
    if (withF) ns.push({ id: 'f', label: tx.parts.follow, len: L.f, d: pos.f[0], y: pos.f[1], p: 'qa1', st: s('f') });
    if (withS2) ns.push({ id: 's2', label: tx.nodes.s2, len: L.s2 + L.q4, d: pos.s2[0], y: pos.s2[1], p: 'root', st: s('s2') });
    return ns;
  }

  const steps: Step[] = [
    { tab: tx.tabs[0], req: [{ name: tx.parts.sys, len: L.sys, hit: false }, { name: tx.parts.docA, len: L.A, hit: false }, { name: tx.parts.q1, len: L.q1, hit: false }],
      nodes: [
        { id: 'sys', label: tx.nodes.sysAll, len: L.sys + L.A + L.q1 + L.a1, d: 1, y: 80, p: 'root', st: 'new', w: 236 },
      ],
      note: tx.notes[0] },
    { tab: tx.tabs[1], req: [{ name: tx.parts.sys, len: L.sys, hit: true }, { name: tx.parts.docA, len: L.A, hit: true }, { name: tx.parts.q2, len: L.q2, hit: false }],
      nodes: [
        { id: 'sys', label: tx.nodes.sysA, len: L.sys + L.A, d: 1, y: 80, p: 'root', st: 'hit' },
        { id: 'qa1', label: tx.nodes.qa1, len: L.q1 + L.a1, d: 2, y: 48, p: 'sys', st: 'idle' },
        { id: 'q2', label: tx.parts.q2, len: L.q2, d: 2, y: 112, p: 'sys', st: 'new' },
      ],
      note: tx.notes[1] },
    { tab: tx.tabs[2], req: [{ name: tx.parts.sys, len: L.sys, hit: true }, { name: tx.parts.docB, len: L.B, hit: false }, { name: tx.parts.q3, len: L.q3, hit: false }],
      nodes: full({ sys: 'hit', b3: 'new' }, false, false),
      note: tx.notes[2] },
    { tab: tx.tabs[3], req: [{ name: tx.parts.sys, len: L.sys, hit: true }, { name: tx.parts.docA, len: L.A, hit: true }, { name: tx.parts.q1, len: L.q1, hit: true }, { name: tx.parts.a1, len: L.a1, hit: true }, { name: tx.parts.follow, len: L.f, hit: false }],
      nodes: full({ sys: 'hit', docA: 'hit', qa1: 'hit', f: 'new' }, true, false),
      note: tx.notes[3] },
    { tab: tx.tabs[4], req: [{ name: tx.parts.sys2, len: L.s2, hit: false }, { name: tx.parts.q4, len: L.q4, hit: false }],
      nodes: full({ s2: 'new' }, true, true),
      note: tx.notes[4] },
    { tab: tx.tabs[5], req: [],
      nodes: full({ q2: 'evict' }, true, true),
      note: tx.notes[5] },
  ];

  let si = $state(0);
  let step = $derived(steps[si]);
  let total = $derived(step.req.reduce((a, r) => a + r.len, 0));
  let hit = $derived(step.req.filter((r) => r.hit).reduce((a, r) => a + r.len, 0));
  // Up to this step: how much would be prefilled without reuse, and how much with reuse
  let sums = $derived.by(() => {
    let all = 0, run = 0;
    for (let i = 0; i <= si; i++) for (const r of steps[i].req) { all += r.len; if (!r.hit) run += r.len; }
    return { all, run };
  });

  const W = 660, H = 220, X0 = 14, DX = 132, NW = 116, NH = 34;
  const nw = (n: N) => n.w ?? NW;
  const nx = (d: number) => X0 + 18 + (d - 1) * DX;
  const RY = 96;
  let byId = $derived(Object.fromEntries(step.nodes.map((n) => [n.id, n])));
  const fmt = (x: number) => x.toLocaleString('en-US');

  // Narrow drawing for phones: the same nodes as an indented outline, one row per node in depth-first order, drawn about
  // as wide as a phone shows it (the sideways tree is 660 wide, so on a phone its text shrank to about 4 px).
  // Rows keep this order in every step; a new node takes its row and the rows below it move down one.
  const ORDER = ['sys', 'docA', 'qa1', 'f', 'q2', 'b3', 's2'];
  const WN = 280, RH = 42, TOP = 16, IND = 16, RX0 = 10;
  const HN = TOP + Math.max(...steps.map((s) => s.nodes.length)) * RH;
  let rows = $derived([...step.nodes].sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id)));
  let rowOf = $derived(Object.fromEntries(rows.map((n, i) => [n.id, i])));
  const rx = (d: number) => RX0 + d * IND;
  const ry = (i: number) => TOP + i * RH;
</script>

{#snippet nodeText(n: N, w: number)}
  <text x="8" y="14.5" class="lab">{n.label}</text>
  <text x="8" y="28" class="len">{tx.tokens(fmt(n.len))}</text>
  {#if n.st === 'evict'}<path d="M {w - 13} 6 l 7 7 m 0 -7 l -7 7" class="x" />{/if}
{/snippet}

<!-- Each drawing keeps its own pattern: a pattern inside a drawing that is display: none does not paint in the other one -->
{#snippet hatchDef(id: string)}
  <defs>
    <pattern {id} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="5" class="hatch-line" />
    </pattern>
  </defs>
{/snippet}

<figure class="figure rx">
  <div class="figure-body">
    <ol class="steps" aria-label={tx.stepsLabel}>
      {#each steps as s, i}
        <li><button type="button" class="step-btn" aria-pressed={si === i} onclick={() => (si = i)}>{s.tab}</button></li>
      {/each}
    </ol>

    <div class="req" aria-label={tx.reqLabel}>
      {#if step.req.length}
        <span class="req-label">{tx.req}</span>
        <div class="req-bar">
          {#each step.req as r}
            <span class="part" class:hit={r.hit} style="--grow: {Math.max(r.len, 260)}">{r.name} <b class="num">{fmt(r.len)}</b></span>
          {/each}
        </div>
      {:else}
        <span class="req-label">{tx.noReq}</span>
        <div class="req-bar empty"></div>
      {/if}
    </div>

    <svg viewBox="0 0 {W} {H}" class="tree tree-wide" role="img" aria-label={tx.treeLabel}>
      <circle cx={X0} cy={RY} r="5" class="root" />
      {#each step.nodes as n (n.id)}
        {@const par = n.p === 'root' ? null : byId[n.p]}
        <path class="edge" d="M {par ? nx(par.d) + nw(par) : X0 + 5} {par ? par.y + NH / 2 : RY} C {(par ? nx(par.d) + nw(par) : X0) + 8} {par ? par.y + NH / 2 : RY}, {nx(n.d) - 8} {n.y + NH / 2}, {nx(n.d)} {n.y + NH / 2}" class:gone={n.st === 'evict'} />
      {/each}
      {#each step.nodes as n (n.id)}
        <g class="node {n.st}" style="transform: translate({nx(n.d)}px, {n.y}px)">
          <rect width={nw(n)} height={NH} rx="4" />
          {#if n.st === 'hit'}<rect width={nw(n)} height={NH} rx="4" class="hatch" />{/if}
          {@render nodeText(n, nw(n))}
        </g>
      {/each}
      {@render hatchDef('rx-hatch')}
    </svg>

    <svg viewBox="0 0 {WN} {HN}" class="tree tree-narrow" role="img" aria-label={tx.treeLabel}>
      <circle cx={RX0} cy="6" r="4.5" class="root" />
      {#each rows as n, i (n.id)}
        {@const par = n.p === 'root' ? null : byId[n.p]}
        <path class="edge" d="M {par ? rx(par.d) + 10 : RX0} {par ? ry(rowOf[par.id]) + NH : 10} V {ry(i) + NH / 2} H {rx(n.d)}" class:gone={n.st === 'evict'} />
      {/each}
      {#each rows as n, i (n.id)}
        <g class="node {n.st}" style="transform: translate({rx(n.d)}px, {ry(i)}px)">
          <rect width={WN - rx(n.d) - 2} height={NH} rx="4" />
          {#if n.st === 'hit'}<rect width={WN - rx(n.d) - 2} height={NH} rx="4" class="hatch hatch-n" />{/if}
          {@render nodeText(n, WN - rx(n.d) - 2)}
        </g>
      {/each}
      {@render hatchDef('rx-hatch-n')}
    </svg>
    <div class="legend" aria-hidden="true">
      <span><i class="sw sw-hit"></i>{tx.legend.hit}</span>
      <span><i class="sw sw-new"></i>{tx.legend.fresh}</span>
      <span><i class="sw sw-idle"></i>{tx.legend.idle}</span>
      <span><i class="sw sw-evict"></i>{tx.legend.evict}</span>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num">{step.req.length ? `${fmt(hit)} / ${fmt(total)}` : '—'}</span>
        <span class="k">{tx.stats.hit.k}</span>
        <span class="k2">{tx.stats.hit.k2(step.req.length ? fmt(total - hit) : null)}</span>
      </div>
      <div class="stat">
        <span class="v num">{fmt(sums.run)}</span>
        <span class="k">{tx.stats.run.k}</span>
        <span class="k2">{tx.stats.run.k2(fmt(sums.all))}</span>
      </div>
      <p class="state">{step.note}</p>
    </div>
  </div>
  <figcaption class="caption">
    {tx.caption[0]}<code>scripts/radix-attention/radix_demo.py</code>{tx.caption[1]}
  </figcaption>
</figure>

<style>
  .steps { list-style: none; display: flex; justify-content: center; flex-wrap: wrap; gap: 0.3rem; padding: 0; margin: 0 0 1.2rem; }
  .step-btn { font: inherit; font-size: 0.82rem; min-height: 32px; padding: 0 0.75rem; border: 1px solid var(--line); border-radius: var(--r-sm); background: none; color: var(--text); cursor: pointer; transition: background-color var(--dur-1) var(--ease-out), color var(--dur-1) var(--ease-out), transform var(--dur-1) var(--ease-out); }
  .step-btn:active { transform: scale(0.97); }
  .step-btn:hover { color: var(--ink); background: var(--wash); }
  .step-btn[aria-pressed='true'] { color: var(--ink); background: var(--wash); border-color: var(--soft); }

  .req { display: grid; grid-template-columns: 4.5rem 1fr; gap: 0.6rem; align-items: center; max-width: 44rem; margin: 0 auto 0.9rem; }
  .req-label { font-size: 0.78rem; color: var(--soft); }
  .req-bar { display: flex; gap: 3px; height: 1.9rem; }
  /* Width follows the token count (floored at 260 so short parts stay readable) */
  .part { flex: var(--grow) 1 0; display: flex; align-items: center; justify-content: center; gap: 0.35rem; min-width: 5.2rem; padding: 0 0.3rem; font-size: 0.74rem; border-radius: 3px; border: 1.25px solid var(--fig-ink); color: var(--ink); white-space: nowrap; overflow: hidden; }
  .part b { font-weight: 400; color: var(--soft); }
  .part.hit { background: repeating-linear-gradient(45deg, color-mix(in srgb, var(--fig-ink) 22%, var(--surface)) 0 1.5px, var(--surface) 1.5px 5px); border-color: var(--fig-soft); }

  .tree { width: 100%; height: auto; display: block; }
  .tree-narrow { display: none; }
  .root { fill: var(--fig-ink); }
  .edge { fill: none; stroke: var(--fig-line); stroke-width: 1.25; transition: opacity var(--dur-2) var(--ease-out); }
  .edge.gone { opacity: 0.35; stroke-dasharray: 3 2; }
  .node { transition: transform var(--dur-3) var(--ease-move); }
  .node rect { fill: var(--surface); stroke: var(--fig-soft); stroke-width: 1; transition: stroke var(--dur-2) var(--ease-out), opacity var(--dur-2) var(--ease-out); }
  .node.new rect { stroke: var(--fig-ink); stroke-width: 1.75; }
  .node.hit rect { stroke: var(--fig-ink); stroke-width: 1.25; }
  .node .hatch { fill: url(#rx-hatch); stroke: none; }
  .node .hatch-n { fill: url(#rx-hatch-n); }
  :global(.rx .hatch-line) { stroke: color-mix(in srgb, var(--fig-ink) 25%, var(--surface)); stroke-width: 2; }
  .node.evict rect { stroke-dasharray: 3 2; }
  .node.evict text { opacity: 0.45; }
  /* Drawing units: the sideways tree is shown at 0.8–1×, so 12.5 and 11.5 units stay at least about 10 and 9.5 px */
  .lab { font-size: 12.5px; fill: var(--ink); }
  .len { font-size: 11.5px; fill: var(--soft); font-variant-numeric: tabular-nums; }
  .x { stroke: var(--c-bad); stroke-width: 1.5; fill: none; }

  .legend { display: flex; flex-wrap: wrap; justify-content: center; gap: 1.1rem; margin-top: 0.4rem; font-size: 0.74rem; color: var(--soft); }
  .legend span { display: inline-flex; align-items: center; gap: 0.35rem; }
  .sw { width: 0.9rem; height: 0.7rem; border-radius: 2px; display: inline-block; border: 1px solid var(--fig-soft); }
  .sw-hit { border-color: var(--fig-ink); background: repeating-linear-gradient(45deg, color-mix(in srgb, var(--fig-ink) 25%, var(--surface)) 0 1.5px, var(--surface) 1.5px 4px); }
  .sw-new { border: 1.75px solid var(--fig-ink); }
  .sw-evict { border-style: dashed; }

  .readout { max-width: 46rem; margin: 1.2rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2.5rem; row-gap: 0.6rem; align-items: start; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  /* Narrow figures: the label goes above the bar. */
  /* Below 36rem the sideways tree would be shown under 0.8×; phones get the outline instead, capped at 18rem (about 1×) */
  @container (max-width: 36rem) {
    .tree-wide { display: none; }
    .tree-narrow { display: block; max-width: 18rem; margin-inline: auto; }
  }
  @container (max-width: 34rem) {
    .req { grid-template-columns: minmax(0, 1fr); gap: 0.3rem; }
  }
  /* Below 44rem, widths proportional to the token count leave the short parts too little room: at tablet width
     “系统提示 1,200” is cut, on a phone “问题 1” and “追问” get about 22 px. Each part first takes the width of its text,
     the remaining width is still shared by token count, and the parts wrap onto a second line when they do not fit. */
  @container (max-width: 44rem) {
    .req-bar { flex-wrap: wrap; height: auto; min-height: 1.9rem; }
    .part { flex: var(--grow) 1 auto; min-width: 0; height: 1.9rem; }
  }
</style>
