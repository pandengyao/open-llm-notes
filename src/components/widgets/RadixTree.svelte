<script lang="ts">
  // Prefix tree (radix tree): requests arrive one after another; see how long each one's hit is and how the tree grows, splits and evicts.
  // Values match scripts/radix-attention/radix_demo.py; token lengths are illustrative.
  // A radix tree stores a whole run of tokens on each edge: an unbranched chain is merged into one node, and a node is split when a new request shares only part of it.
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
      { id: 'sys', label: '系统提示', len: L.sys, d: pos.sys[0], y: pos.sys[1], p: 'root', st: s('sys') },
      { id: 'docA', label: '文档 A', len: L.A, d: pos.docA[0], y: pos.docA[1], p: 'sys', st: s('docA') },
      { id: 'qa1', label: '问题 1 + 回答 1', len: L.q1 + L.a1, d: pos.qa1[0], y: pos.qa1[1], p: 'docA', st: s('qa1') },
      { id: 'q2', label: '问题 2', len: L.q2, d: pos.q2[0], y: pos.q2[1], p: 'docA', st: s('q2') },
      { id: 'b3', label: '文档 B + 问题 3', len: L.B + L.q3, d: pos.b3[0], y: pos.b3[1], p: 'sys', st: s('b3') },
    ];
    if (withF) ns.push({ id: 'f', label: '追问', len: L.f, d: pos.f[0], y: pos.f[1], p: 'qa1', st: s('f') });
    if (withS2) ns.push({ id: 's2', label: '另一提示 + 问题 4', len: L.s2 + L.q4, d: pos.s2[0], y: pos.s2[1], p: 'root', st: s('s2') });
    return ns;
  }

  const steps: Step[] = [
    { tab: '请求 1', req: [{ name: '系统提示', len: L.sys, hit: false }, { name: '文档 A', len: L.A, hit: false }, { name: '问题 1', len: L.q1, hit: false }],
      nodes: [
        { id: 'sys', label: '系统提示 + 文档 A + 问题 1 + 回答 1', len: L.sys + L.A + L.q1 + L.a1, d: 1, y: 80, p: 'root', st: 'new', w: 236 },
      ],
      note: '树是空的，4240 个 token 全部要算。算完不丢弃：提示和生成的 300 个 token 的回答都留在树上。没有分叉的一整串只占一个节点，这是基数树（radix tree）和每个 token 一个节点的前缀树（trie）不同的地方。' },
    { tab: '请求 2', req: [{ name: '系统提示', len: L.sys, hit: true }, { name: '文档 A', len: L.A, hit: true }, { name: '问题 2', len: L.q2, hit: false }],
      nodes: [
        { id: 'sys', label: '系统提示 + 文档 A', len: L.sys + L.A, d: 1, y: 80, p: 'root', st: 'hit' },
        { id: 'qa1', label: '问题 1 + 回答 1', len: L.q1 + L.a1, d: 2, y: 48, p: 'sys', st: 'idle' },
        { id: 'q2', label: '问题 2', len: L.q2, d: 2, y: 112, p: 'sys', st: 'new' },
      ],
      note: '前 4200 个 token 和请求 1 一样，直接用缓存，只算“问题 2”这 35 个。原来那个节点只有前一段相同，于是在“问题”之前拆成两段，下面长出两个分支。拆节点只改树的记录，缓存本身不需要移动。' },
    { tab: '请求 3', req: [{ name: '系统提示', len: L.sys, hit: true }, { name: '文档 B', len: L.B, hit: false }, { name: '问题 3', len: L.q3, hit: false }],
      nodes: full({ sys: 'hit', b3: 'new' }, false, false),
      note: '只有系统提示相同，命中 1200 个，文档 B 和问题 3 的 2550 个要重新算。“系统提示 + 文档 A”这个节点又被拆开一次。' },
    { tab: '请求 4', req: [{ name: '系统提示', len: L.sys, hit: true }, { name: '文档 A', len: L.A, hit: true }, { name: '问题 1', len: L.q1, hit: true }, { name: '回答 1', len: L.a1, hit: true }, { name: '追问', len: L.f, hit: false }],
      nodes: full({ sys: 'hit', docA: 'hit', qa1: 'hit', f: 'new' }, true, false),
      note: '请求 1 那段对话的第二轮：上一轮的提示和模型的回答都在树上，4570 个 token 里命中 4540 个，只算新的追问。多轮对话正是前缀复用节省最多的场景。' },
    { tab: '请求 5', req: [{ name: '另一个系统提示', len: L.s2, hit: false }, { name: '问题 4', len: L.q4, hit: false }],
      nodes: full({ s2: 'new' }, true, true),
      note: '开头就不一样，一个 token 也没命中，从根上长出一个新分支。前缀缓存只认从第一个 token 开始的相同部分：中间有一段相同也用不上，因为那段的 K、V 取决于它前面的所有 token。' },
    { tab: '显存满了', req: [],
      nodes: full({ q2: 'evict' }, true, true),
      note: '要给新请求腾地方时，先淘汰最久没用过的叶子。这里是“问题 2”，上次用到还是请求 2。先删叶子，共同的祖先（系统提示、文档 A）还能继续被其他请求复用，等它们自己变成叶子才会被淘汰。正在处理的请求用到的节点不能删。' },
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
  <text x="8" y="28" class="len">{fmt(n.len)} 个 token</text>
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
    <ol class="steps" aria-label="第几条请求">
      {#each steps as s, i}
        <li><button type="button" class="step-btn" aria-pressed={si === i} onclick={() => (si = i)}>{s.tab}</button></li>
      {/each}
    </ol>

    <div class="req" aria-label="这条请求的内容">
      {#if step.req.length}
        <span class="req-label">这条请求</span>
        <div class="req-bar">
          {#each step.req as r}
            <span class="part" class:hit={r.hit} style="--grow: {Math.max(r.len, 260)}">{r.name} <b class="num">{fmt(r.len)}</b></span>
          {/each}
        </div>
      {:else}
        <span class="req-label">没有新请求</span>
        <div class="req-bar empty"></div>
      {/if}
    </div>

    <svg viewBox="0 0 {W} {H}" class="tree tree-wide" role="img" aria-label="前缀树当前的样子">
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

    <svg viewBox="0 0 {WN} {HN}" class="tree tree-narrow" role="img" aria-label="前缀树当前的样子">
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
      <span><i class="sw sw-hit"></i>这次命中（直接用缓存）</span>
      <span><i class="sw sw-new"></i>这次新计算、加入树中</span>
      <span><i class="sw sw-idle"></i>留在树上，这次没用到</span>
      <span><i class="sw sw-evict"></i>被淘汰</span>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num">{step.req.length ? `${fmt(hit)} / ${fmt(total)}` : '—'}</span>
        <span class="k">这条请求命中的 token</span>
        <span class="k2">{step.req.length ? `只需预填充 ${fmt(total - hit)} 个` : '这一步没有新请求'}</span>
      </div>
      <div class="stat">
        <span class="v num">{fmt(sums.run)}</span>
        <span class="k">到这一步累计预填充的 token</span>
        <span class="k2">不复用前缀要算 {fmt(sums.all)} 个</span>
      </div>
      <p class="state">{step.note}</p>
    </div>
  </div>
  <figcaption class="caption">
    示意数据：各段的长度是假设的，树里只画了请求 1 生成的回答（请求 4 是那段对话的下一轮），其余请求的回答省略。一个节点的缓存是这段 token 在每一层的 K、V。计算见 <code>scripts/radix-attention/radix_demo.py</code>；淘汰规则（先删最久没用的叶子、正在用的节点不删）见 SGLang 论文 §3。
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
