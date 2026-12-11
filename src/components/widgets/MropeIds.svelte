<script lang="ts">
  // An image inserted mid-text: what position index each image token gets, 1D RoPE (flattened row by row, one position index) vs. M-RoPE (three position indices: time, row, column).
  // Position index rules follow Qwen2-VL (Wang et al., 2024, arXiv:2409.12191, §2.1) and transformers' get_rope_index:
  // text uses the same position index on all three axes; image tokens keep the time index constant, with row/column index = start + row/column offset;
  // text after the image continues from start + max(rows, columns). The grid is image tokens after 2×2 merging; the image content is illustrative.
  // Only one variable changes at a time: the top control switches the indexing scheme, the bottom one the image's column count; click any tile to see how far its index is from the tile directly below.
  import { fade } from 'svelte/transition';
  import { t } from '../../lib/motion';

  type Mode = '1d' | 'm';
  let mode: Mode = $state('1d');
  const widths = [4, 6, 8];
  let W = $state(6);
  const H = 4;
  const before = ['图里'];
  const after = ['有', '什么'];
  let selR = $state(1), selC = $state(2);
  const S0 = before.length; // the image starts at this position index

  const id1 = (r: number, c: number) => S0 + r * W + c;
  const idm = (r: number, c: number) => [S0, S0 + r, S0 + c];
  let after1 = $derived(after.map((_, i) => S0 + H * W + i));
  let afterM = $derived(after.map((_, i) => S0 + Math.max(H, W) + i));
  let below = $derived(Math.min(selR + 1, H - 1) === selR ? selR - 1 : selR + 1); // on the last row, compare with the tile above instead
  let dirWord = $derived(below > selR ? '正下方' : '正上方');
  let d1 = $derived(Math.abs(id1(below, selC) - id1(selR, selC)));
  let shade = (r: number, c: number) => 0.14 + (((r * 7 + c * 5) % 6) / 6) * 0.5;

  const fmtM = (v: number[]) => `(${v.join(', ')})`;
  // layout
  const CW = 62, GAP = 4;
  let gridW = $derived(W * (CW + GAP) - GAP);
</script>

<figure class="figure mrid">
  <div class="figure-body">
    <div class="top">
      <div class="modes" role="radiogroup" aria-label="图像 token 的位置索引怎么给">
        <button type="button" class="chip-btn" role="radio" aria-checked={mode === '1d'} onclick={() => (mode = '1d')}>一维 RoPE：按行排成一串</button>
        <button type="button" class="chip-btn" role="radio" aria-checked={mode === 'm'} onclick={() => (mode = 'm')}>M-RoPE：时间、行、列各一个位置索引</button>
      </div>
      <div class="ws" role="radiogroup" aria-label="图有几列">
        <span class="lab">图宽</span>
        {#each widths as w}<button type="button" class="step-btn" role="radio" aria-checked={W === w} onclick={() => { W = w; selC = Math.min(selC, w - 1); }}>{w} 列</button>{/each}
      </div>
    </div>

    <div class="seq">
      {#each before as w, i}
        <span class="txt"><span class="tw">{w}</span><span class="pid num">{mode === '1d' ? i : fmtM([i, i, i])}</span></span>
      {/each}
      <div class="image-window">
        <div class="img" style="--grid-width: {gridW}px; --grid-cols: {W}" role="radiogroup" aria-label="图像 token，点一块选中">
          {#each Array(H) as _, r}
            {#each Array(W) as _, c}
              <button type="button" class="patch" role="radio" aria-checked={selR === r && selC === c}
                class:pair={r === below && c === selC}
                style="--sh: {shade(r, c) * 100}%" onclick={() => { selR = r; selC = c; }}>
                <span class="pid num">{mode === '1d' ? id1(r, c) : fmtM(idm(r, c))}</span>
              </button>
            {/each}
          {/each}
        </div>
      </div>
      {#each after as w, i}
        <span class="txt"><span class="tw">{w}</span><span class="pid num" class:jump={i === 0}>{mode === '1d' ? after1[i] : fmtM([afterM[i], afterM[i], afterM[i]])}</span></span>
      {/each}
    </div>

    <div class="readout">
      <div class="stat">
        <span class="v num" class:bad={mode === '1d' && d1 > 1}>{mode === '1d' ? d1 : '(0, 1, 0)'}</span>
        <span class="k">选中的块和{dirWord}那块，索引差多少</span>
        <span class="k2">{mode === '1d' ? `图上只隔 1 行，索引却隔了 ${W}：正好是图宽` : '只有“行”那个索引差 1，和图多宽无关'}</span>
      </div>
      <div class="stat">
        <span class="v num">{mode === '1d' ? after1[0] : afterM[0]}</span>
        <span class="k">图后第一个字“{after[0]}”的索引</span>
        <span class="k2">{mode === '1d' ? `图占了 ${H * W} 个位置` : `图只占 max(${H}, ${W}) = ${Math.max(H, W)} 个位置`}</span>
      </div>
      {#key mode + W}
        <p class="state" in:fade={t(2)}>
          {#if mode === '1d'}
            按行展开以后，左右相邻的块索引差 1，上下相邻的块差 {W}，而一行的最后一块和下一行的第一块也只差 1，可它们在图上横跨几乎整行，并不相邻。索引的远近和图上的远近对不上。
          {:else}
            每块有三个位置索引：时间（一张图里都一样）、第几行、第几列。上下相邻只差行号，左右相邻只差列号，换一个图宽也不变。文字的三个位置索引相同，退回普通 RoPE。
          {/if}
        </p>
      {/key}
    </div>
  </div>
  <figcaption class="caption">
    位置索引的规则按 Qwen2-VL 论文 §2.1 和 transformers 里 Qwen2-VL 的 get_rope_index：一格是 2×2 个图像块合并成的一个 token，图片内容是示意；图像前后的 vision_start、vision_end 两个特殊 token 省略了。M-RoPE 下图后的文字从“图开始的索引 + max(行数, 列数)”接着编，所以三个索引都比图里最大的行号、列号大。
  </figcaption>
</figure>

<style>
  .top { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 0.6rem 1.4rem; margin-bottom: 1.2rem; }
  .modes, .ws { display: flex; gap: 0.35rem; align-items: center; }
  .lab { font-size: 0.86rem; color: var(--soft); margin-right: 0.15rem; }
  .step-btn { font: inherit; font-size: 0.8rem; min-height: 30px; padding: 0 0.6rem; border: 1px solid var(--line); border-radius: var(--r-sm); background: none; color: var(--text); cursor: pointer; transition: background-color var(--dur-1) var(--ease-out), color var(--dur-1) var(--ease-out), border-color var(--dur-1) var(--ease-out); }
  .step-btn:hover { color: var(--ink); background: var(--wash); }
  .step-btn[aria-checked='true'] { color: var(--ink); background: var(--wash); border-color: var(--soft); }

  .seq { display: flex; align-items: center; justify-content: center; gap: 0.4rem; min-height: calc(4 * 40px + 3 * 4px); }
  .txt { display: flex; flex-direction: column; align-items: center; gap: 0.25rem; padding: 0.35rem 0.45rem; border: 1px solid var(--line); border-radius: var(--r-sm); background: var(--surface); }
  .tw { font-family: var(--font-serif); font-size: 1rem; color: var(--ink); white-space: nowrap; }
  .pid { font-size: 0.7rem; color: var(--soft); white-space: nowrap; }
  .txt .pid.jump { color: var(--ink); }
  .img { display: grid; grid-template-columns: repeat(var(--grid-cols), minmax(0, 1fr)); width: var(--grid-width); gap: 4px; flex: none; }
  .patch { height: 40px; padding: 0; border: none; border-radius: 3px; cursor: pointer; font: inherit;
    background: color-mix(in srgb, var(--fig-ink) var(--sh), var(--surface)); box-shadow: inset 0 0 0 1px transparent;
    display: grid; place-items: end center; padding-bottom: 3px; transition: box-shadow var(--dur-1) var(--ease-out); }
  .patch .pid { font-size: 0.64rem; color: var(--ink); background: color-mix(in srgb, var(--surface) 82%, transparent); padding: 0 3px; border-radius: 2px; }
  .patch:hover { box-shadow: inset 0 0 0 1.5px var(--fig-soft); }
  .patch[aria-checked='true'] { box-shadow: inset 0 0 0 2px var(--fig-ink); }
  .patch.pair { box-shadow: inset 0 0 0 2px var(--fig-ink), inset 0 0 0 4px var(--surface); }

  .readout { max-width: 46rem; margin: 1.3rem auto 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 2rem; row-gap: 0.5rem; }
  .stat { display: flex; flex-direction: column; }
  .v { font-size: 2.1rem; font-weight: 700; line-height: 1.1; color: var(--ink); letter-spacing: -0.02em; transition: color var(--dur-2) var(--ease-out); }
  .v.bad { color: var(--c-bad-ink); }
  .k { font-size: 0.78rem; color: var(--soft); margin-top: 0.3rem; }
  .k2 { font-size: 0.72rem; color: var(--soft); margin-top: 0.1rem; min-height: 1.4em; }
  .state { grid-column: 1 / -1; min-height: calc(1.7em * 3); margin: 0.2rem 0 0; font-family: var(--font-serif); font-size: 1rem; line-height: 1.7; color: var(--text); }
  @container (max-width: 34rem) {
    .modes, .ws { flex-wrap: wrap; justify-content: center; }
    .seq { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); justify-items: center; justify-content: center; }
    .image-window { grid-column: 1 / -1; width: 100%; overflow-x: auto; }
    .img { width: min(var(--grid-width), 100%); min-width: calc(var(--grid-cols) * 2.45rem); margin-inline: auto; }
  }
</style>
