// Small, unlabelled cover motifs. These are illustrations, never observations or model data.
type Paint = 'blue' | 'green' | 'amber' | 'red' | 'purple' | 'paper' | 'bg' | 'stroke';
const rect = (x: number, y: number, w: number, h: number, c: Paint = 'paper', r = 5) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="var(--${c})"/>`;
const circle = (x: number, y: number, r: number, c: Paint = 'paper') =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="var(--${c})"/>`;
const path = (d: string, c?: Paint) => `<path d="${d}"${c ? ` fill="var(--${c})"` : ''}/>`;
const repeat = (n: number, f: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => f(i)).join('');
const tiles = (x: number, y: number, n: number, c: Paint, step = 22) =>
  repeat(n, (i) => rect(x + step * i, y, step - 4, 16, c, 3));
const matrix = (
  x: number,
  y: number,
  n: number,
  m: number,
  step: number,
  paint: (i: number, j: number) => Paint,
) =>
  repeat(n, (i) =>
    repeat(m, (j) => rect(x + j * step, y + i * step, step - 3, step - 3, paint(i, j), 2)),
  );
const bars = (x: number, y: number, heights: number[], paint: Paint = 'blue', step = 21) =>
  heights.map((h, i) => rect(x + i * step, y - h, step - 6, h, paint, 3)).join('');
const page = (x: number, y: number, c: Paint = 'paper') =>
  rect(x, y, 52, 68, c) + path(`M${x + 10} ${y + 17}h31m-31 12h25m-25 12h32m-32 12h18`);
const chip = (x: number, y: number, c: Paint) =>
  rect(x, y, 43, 37, c, 7) +
  rect(x + 10, y + 8, 23, 21, 'bg', 3) +
  repeat(3, (i) => path(`M${x + 9 + i * 12} ${y - 5}v5m0 37v5`));
const terminal = () =>
  rect(24, 15, 168, 86, 'paper', 9) +
  path('M24 36H192') +
  circle(38, 26, 3, 'amber') +
  circle(50, 26, 3, 'green');
const arrow = (x: number, y: number, w: number) => path(`M${x} ${y}h${w}l-6 -5m6 5-6 5`);
const covers: Record<string, () => string> = {
  // Paper folds distinguish planned titles. No layer counts, tensors or benchmark values.
  'qwen4-35b-a3b': () =>
    path('M24 48L191 12 121 101 91 68Z', 'blue') +
    path('M75 61L191 12 91 68 75 91Z', 'green') +
    path('M75 91L91 68 101 79Z', 'amber'),
  'deepseek-v4.1-flash': () =>
    path('M27 65L68 96H153L190 65Z', 'blue') +
    path('M53 65L107 11V65Z', 'green') +
    path('M115 23L158 65H115Z', 'amber') +
    path('M68 96L107 65 153 96M39 104H175'),
  'kimi-k3.1-pro': () =>
    path('M109 8L161 37 109 90 57 37Z', 'purple') +
    path('M57 37H109V90Z', 'blue') +
    path('M109 8L161 37H109Z', 'amber') +
    path('M109 90Q116 109 144 97T183 101') +
    path('M141 92L151 95 151 88 141 100Z', 'green'),
  'amazon-ergo': () =>
    path('M25 93L81 25 138 93Z', 'green') +
    path('M81 25L68 93H138Z', 'blue') +
    path('M81 93L137 12 194 93Z', 'amber') +
    path('M137 12L122 93H194Z', 'purple') +
    path('M113 47L137 12 160 45 144 40 132 50 124 43Z', 'paper'),
  'inkling-2-mini': () =>
    path('M107 94L55 79 29 35 79 51Z', 'green') +
    path('M107 94L160 79 187 35 137 51Z', 'blue') +
    path('M107 94L74 44 107 10 140 44Z', 'purple') +
    path('M107 10V94L140 44Z', 'red') +
    path('M29 35L107 94 187 35'),
  'glm-5.3-flash': () =>
    path('M35 90L82 14 111 14 82 61 151 34 181 34 137 103H105L131 62 64 90Z', 'amber') +
    path('M35 90L82 61 111 14Z', 'purple') +
    path('M105 103L131 62 181 34Z', 'blue') +
    path('M64 90L82 61M151 34L131 62'),
  'qwen3.8-27b': () =>
    path('M109 96L27 51 49 25 77 14 108 9 140 14 169 25 191 51Z', 'blue') +
    path('M109 96L49 25 77 14Z', 'green') +
    path('M109 96L108 9 140 14Z', 'amber') +
    path('M109 96L169 25 191 51Z', 'purple') +
    circle(109, 96, 6, 'paper'),
  'minimax-m3.1-flash': () =>
    path('M26 17L91 34 108 65 61 90 51 53Z', 'blue') +
    path('M190 17L125 34 108 65 155 90 165 53Z', 'green') +
    path('M108 65L73 104 61 90Z', 'purple') +
    path('M108 65L143 104 155 90Z', 'amber') +
    path('M26 17L108 65 190 17M108 65L101 38M108 65L115 38'),
  transformer: () =>
    rect(14, 21, 24, 18, 'blue') +
    rect(14, 49, 24, 18, 'green') +
    rect(14, 77, 24, 18, 'amber') +
    path('M38 30H77M38 58H77M38 86H77') +
    rect(85, 10, 56, 76, 'blue', 7) +
    rect(76, 20, 56, 76, 'green', 7) +
    rect(67, 30, 56, 76, 'paper', 7) +
    path('M79 47h32m-32 10h22m-22 20h32m-32 10h22') +
    arrow(141, 58, 21) +
    rect(171, 34, 33, 10, 'amber', 3) +
    rect(171, 53, 21, 10, 'blue', 3) +
    rect(171, 72, 11, 10, 'blue', 3),
  tokenizer: () =>
    rect(20, 16, 176, 26, 'paper') +
    path('M38 29h15m6 0h10m8 0h30m8 0h17m7 0h39M49 47v14m45-14v14m54-14v14') +
    rect(20, 66, 51, 29, 'green') +
    rect(78, 66, 32, 29, 'amber') +
    rect(117, 66, 79, 29, 'blue') +
    path('M34 80h23m31 0h12m30 0h52'),
  embedding: () =>
    tiles(17, 48, 2, 'amber') +
    path('M63 56H94') +
    matrix(95, 14, 4, 5, 22, (i) => (i === 2 ? 'green' : 'paper')) +
    path('M68 56V67H92'),
  attention: () =>
    matrix(32, 14, 5, 5, 18, (i, j) => (i === j ? 'green' : j < i ? 'blue' : 'paper')) +
    path('M132 28H183M132 45H171M132 62H159M132 79H147') +
    repeat(4, (i) => circle(185 - 12 * i, 28 + 17 * i, 4, 'amber')),
  'position-encoding': () =>
    circle(78, 58, 43) +
    path('M25 58H132M78 8V107M78 58L110 32M78 58L114 77M95 68Q104 56 94 45') +
    circle(110, 32, 5, 'amber') +
    circle(114, 77, 5, 'green') +
    path('M140 59q10 -44 21 0t21 0t20 0'),
  'kv-sharing': () =>
    repeat(2, (i) => {
      const x = 29 + 90 * i;
      return (
        path(`M${x} 26l25 55 25-55m-25 0v55`) +
        repeat(3, (j) => circle(x + j * 25, 26, 9, 'blue')) +
        rect(x, 75, 23, 21, 'amber') +
        rect(x + 27, 75, 23, 21, 'green')
      );
    }),
  swa: () =>
    matrix(15, 22, 4, 10, 19, (i, j) =>
      j === 0 ? 'amber' : j >= i + 2 && j <= i + 5 ? 'green' : 'paper',
    ),
  'sparse-compressed': () =>
    matrix(20, 16, 4, 5, 21, (i, j) =>
      [
        [0, 2],
        [2, 4],
        [1, 3],
        [1, 4],
      ][i].includes(j)
        ? 'blue'
        : 'paper',
    ) +
    path('M130 19L154 42V72L130 95Z', 'purple') +
    repeat(3, (i) => rect(166, 21 + i * 26, 29, 20, 'green')),
  'linear-attention': () =>
    path('M22 59H193M52 72V87H166V72') +
    repeat(3, (i) => {
      const x = 33 + i * 56;
      return (
        rect(x, 38, 36, 36, 'green', 8) +
        circle(x + 18, 18, 7, 'blue') +
        path(`M${x + 18} 25v13m-5-6l5 6 5-6`)
      );
    }) +
    arrow(182, 59, 15),
  swiglu: () =>
    path('M32 56H60V27H135L164 56M60 56V86H135L164 56H194') +
    rect(73, 13, 55, 28, 'green') +
    path('M80 30q14 6 20-2l18-8') +
    rect(73, 72, 55, 28, 'blue') +
    circle(164, 56, 12, 'amber') +
    path('M159 51l10 10m0-10-10 10'),
  moe: () =>
    path('M108 25V39M108 39L47 78M108 39L169 78') +
    rect(82, 8, 52, 18, 'blue') +
    path('M108 29L127 44 108 59 89 44Z', 'amber') +
    repeat(4, (i) => rect(30 + 41 * i, 77, 33, 25, i === 0 || i === 3 ? 'green' : 'paper')),
  'ngram-embedding': () =>
    tiles(24, 14, 7, 'blue', 24) +
    path('M49 36v5h67v-5M95 42v5h71v-5M82 41v24m49-18v32') +
    tiles(39, 64, 4, 'green', 18) +
    tiles(110, 81, 4, 'amber', 18),
  residual: () =>
    path('M18 60H199M35 60V20H162V60M52 60V95H182V60') +
    rect(68, 42, 60, 35, 'blue') +
    path('M80 59h35m-17-9v18') +
    circle(162, 60, 11, 'green') +
    path('M157 60h10m-5-5v10'),
  rmsnorm: () =>
    bars(19, 95, [34, 68, 80, 27], 'amber', 18) +
    arrow(93, 56, 26) +
    bars(132, 95, [21, 43, 50, 17], 'green', 18) +
    path('M15 97H89M130 97H203'),
  'lm-head': () =>
    matrix(24, 19, 4, 3, 20, (i, j) => (i === j ? 'green' : 'blue')) +
    arrow(91, 57, 28) +
    bars(131, 96, [14, 53, 27, 70, 20], 'amber', 15),
  mtp: () =>
    rect(28, 74, 160, 26, 'blue') +
    repeat(3, (i) => {
      const x = 40 + 48 * i;
      return path(`M${x + 20} 74V43`) + rect(x, 16, 40, 26, (['green', 'amber', 'purple'] as Paint[])[i]);
    }),
  vlm: () =>
    rect(15, 22, 72, 72, 'blue') +
    path('M15 78L35 52 53 68 65 58 87 80V94H15Z', 'green') +
    circle(75, 34, 6, 'amber') +
    path('M39 22V94M63 22V94M15 46H87M15 70H87') +
    path('M94 59H117M105 48V70') +
    rect(126, 27, 76, 62, 'paper') +
    path('M138 44h51m-51 14h32m-32 14h43'),
  omni: () =>
    rect(14, 19, 48, 36, 'blue') +
    path('M14 51L32 32 50 50 62 38V55H14Z', 'green') +
    repeat(8, (i) => {
      const h = [7, 17, 26, 11, 5, 22, 13, 7][i];
      return path(`M${79 + i * 7} ${38 - h / 2}v${h}`);
    }) +
    rect(151, 19, 47, 36, 'amber') +
    path('M160 30h28m-28 11h20M38 55V69H174V55M105 54V82') +
    tiles(56, 83, 5, 'purple'),
  'kv-cache': () =>
    tiles(19, 26, 4, 'blue', 20) +
    tiles(19, 75, 4, 'green', 20) +
    path('M99 34H117V82H140M99 83H108V33H140') +
    repeat(3, (i) => rect(141, 15 + 31 * i, 55, 24, (['green', 'paper', 'blue'] as Paint[])[i])),
  'radix-attention': () =>
    path('M24 59H79L132 25H187M79 59L132 92H187M132 25L181 56') +
    circle(25, 59, 9, 'green') +
    circle(79, 59, 10, 'green') +
    circle(132, 25, 8, 'blue') +
    circle(132, 92, 8, 'purple') +
    repeat(3, (i) => rect(177, 14 + 34 * i, 24, 21, 'paper')),
  'serving-metrics': () =>
    circle(63, 58, 38, 'blue') +
    path('M63 31V58L82 67M58 12h10M63 12V20') +
    bars(116, 92, [16, 28, 55, 73], 'green') +
    path('M113 94h89'),
  'request-scheduling': () =>
    repeat(4, (i) =>
      tiles(
        19 + 16 * i,
        14 + 24 * i,
        [4, 6, 4, 3][i],
        (['blue', 'green', 'amber', 'purple'] as Paint[])[i],
        23,
      ),
    ) + path('M118 8V108'),
  'pd-disaggregation': () =>
    chip(21, 40, 'blue') +
    arrow(72, 58, 42) +
    repeat(3, (i) => rect(127, 13 + 32 * i, 66, 24, 'green')) +
    path('M115 25V91M115 25h12M115 91h12M115 58h12'),
  parallelism: () =>
    path('M49 33H166M49 86H166M49 33V86M166 33V86') +
    repeat(2, (i) => chip(28 + 117 * i, 13, 'blue') + chip(28 + 117 * i, 66, 'green')) +
    rect(96, 49, 24, 20, 'amber'),
  'expert-parallel': () =>
    path('M64 25L150 92M64 92L150 25M64 25H150M64 92H150') +
    repeat(
      2,
      (i) =>
        rect(22, 13 + i * 66, 45, 26, 'blue') + rect(148, 13 + i * 66, 45, 26, i ? 'green' : 'amber'),
    ),
  'flash-attention': () =>
    matrix(19, 14, 5, 5, 18, (i, j) => (i >= 2 && i < 4 && j < 2 ? 'amber' : 'paper')) +
    path('M53 49L145 27M53 85L145 89') +
    matrix(144, 26, 2, 2, 32, () => 'amber'),
  'speculative-decoding': () =>
    tiles(18, 19, 6, 'purple', 30) +
    path('M31 41v20M61 41v20M91 41v20M121 41v20') +
    tiles(18, 65, 3, 'green', 30) +
    rect(108, 65, 26, 16, 'red') +
    path('M116 69l10 8m-10 0 10-8M134 74l21 20h38'),
  quantization: () =>
    path('M22 12V96H202M25 88C54 88 55 52 84 55S113 28 142 33 170 21 197 14') +
    path('M24 90H65V65H119V45H165V25H197'),
  gptq: () =>
    matrix(42, 11, 5, 7, 19, (_, j) => (j < 2 ? 'green' : j === 2 ? 'amber' : 'paper')) +
    arrow(96, 58, 59),
  awq: () =>
    bars(24, 94, [18, 74, 23, 32], 'amber', 17) +
    arrow(96, 57, 23) +
    bars(128, 94, [32, 42, 37, 35], 'blue', 17) +
    path('M19 95H91M127 95H197'),
  qat: () =>
    path('M54 80Q17 22 94 21H159L152 14M159 21L151 29M160 36Q201 96 124 96H57L64 89M57 96L64 103') +
    tiles(69, 49, 4, 'green'),
  sft: () =>
    repeat(
      3,
      (i) =>
        rect(26, 13 + i * 32, 63, 24, 'blue') +
        arrow(97, 25 + i * 32, 22) +
        rect(129, 13 + i * 32, 62, 24, 'green'),
    ),
  distillation: () =>
    circle(58, 58, 39, 'purple') +
    repeat(3, (i) => circle(43 + 15 * i, 58, 5, 'paper')) +
    arrow(104, 58, 33) +
    circle(167, 58, 22, 'green') +
    circle(167, 58, 5, 'paper'),
  'reward-model': () =>
    path('M41 57L86 25H125M41 57L86 89H125') +
    circle(36, 57, 13, 'blue') +
    rect(85, 12, 57, 26, 'green') +
    rect(85, 76, 57, 26, 'amber') +
    path('M155 23l8 8 19-20M159 81l16 16m-16 0 16-16'),
  'ppo-gae': () =>
    path('M20 78L57 41 101 60 143 25 192 44M20 92H192') +
    repeat(5, (i) =>
      circle([20, 57, 101, 143, 192][i], [78, 41, 60, 25, 44][i], 7, i % 2 ? 'amber' : 'blue'),
    ),
  rloo: () =>
    repeat(5, (i) => circle(31 + i * 38, 26, 12, i === 2 ? 'amber' : 'green')) +
    path('M31 44V60H183V44M69 44V60M145 44V60M107 60V83') +
    rect(80, 82, 54, 21, 'blue'),
  'rlvr-prm': () =>
    repeat(4, (i) => rect(18 + 48 * i, 23, 34, 30, 'blue') + path(`M${27 + 48 * i} 38l7 6 10-13`)) +
    path('M35 60V77H179V60M107 77V95') +
    circle(107, 95, 9, 'green'),
  'agent-rl': () =>
    path('M63 33Q107-6 154 33L145 33M155 33L153 24M146 82Q101 117 56 82L58 92M56 82L66 82') +
    chip(23, 41, 'green') +
    rect(142, 41, 47, 36, 'amber'),
  'agent-loop': () =>
    path('M55 29H163L156 23M163 29L156 35M163 87H55L62 93M55 87L62 81') +
    circle(49, 58, 21, 'blue') +
    circle(167, 58, 21, 'green') +
    path('M44 52l10 6-10 6Z', 'stroke') +
    path('M157 58h20m-10-10v20'),
  'function-calling': () =>
    path('M39 25L176 88M39 88L176 25M39 56H176') +
    repeat(
      3,
      (i) =>
        circle(39, 25 + i * 31, 12, (['blue', 'green', 'amber'] as Paint[])[i]) +
        circle(176, 87 - i * 31, 12, (['blue', 'green', 'amber'] as Paint[])[i]),
    ),
  mcp: () =>
    rect(20, 20, 41, 77, 'green') +
    rect(155, 20, 41, 77, 'amber') +
    arrow(68, 42, 80) +
    path('M148 73H68l6-5m-6 5 6 5'),
  hooks: () =>
    path('M15 36H195M125 36V87H183') +
    circle(57, 36, 9, 'blue') +
    path('M125 20l16 16-16 16-16-16Z', 'amber') +
    rect(157, 73, 44, 28, 'green'),
  'project-instructions': () => page(42, 15, 'blue') + page(81, 24, 'paper') + page(120, 33, 'purple'),
  'agent-skills': () =>
    repeat(3, (i) => rect(20, 15 + 31 * i, 64, 23, i === 1 ? 'purple' : 'paper')) +
    arrow(91, 57, 32) +
    page(138, 23, 'purple'),
  'context-window': () =>
    tiles(16, 24, 8, 'blue', 23) +
    path('M39 53V61H150V53M95 61V74') +
    rect(62, 76, 67, 21, 'purple') +
    tiles(154, 76, 2, 'green', 23),
  'long-term-memory': () =>
    page(23, 16, 'blue') +
    path('M75 46H117M108 38L117 46 108 54') +
    path('M126 34Q159 16 192 34V89Q159 107 126 89Z', 'green') +
    path('M126 34Q159 52 192 34'),
  'prompt-caching': () =>
    repeat(
      2,
      (i) =>
        tiles(20, 27 + 45 * i, 5, 'blue') + tiles(132, 27 + 45 * i, i ? 3 : 2, i ? 'amber' : 'purple'),
    ) + path('M20 50v8h106v-8'),
  'codex-cli': () => terminal() + path('M46 53l17 14-17 14M74 81h33M132 60H169M150 42V78'),
  'claude-code': () =>
    path('M31 17v80m0-66h35m-35 31h35M31 94h35') +
    repeat(3, (i) => rect(65, 20 + 31 * i, 56, 21, i === 1 ? 'blue' : 'paper')) +
    circle(149, 55, 25, 'green') +
    path('M168 73L191 96'),
  'deepseek-harness': () =>
    rect(21, 76, 174, 24, 'purple') +
    repeat(3, (i) => {
      const x = 48 + 60 * i;
      return (
        path(`M${x} 46V76`) +
        rect(x - 21, 17, 42, 30, (['blue', 'amber', 'green'] as Paint[])[i]) +
        rect(x - 6, 47, 12, 9, 'paper', 1) +
        circle(x, 76, 4, 'stroke')
      );
    }),
  'permissions-and-sandbox': () =>
    rect(27, 22, 162, 76, 'paper', 10) +
    path('M92 53V41Q92 17 108 17Q124 17 124 41V53') +
    rect(79, 49, 58, 37, 'amber') +
    circle(108, 63, 5, 'paper') +
    path('M108 68v7'),
  'agent-harness': () =>
    rect(31, 14, 154, 88, 'green', 14) +
    rect(46, 28, 124, 60, 'bg', 8) +
    chip(86, 39, 'blue') +
    path('M46 58H80M136 58H169'),
  'task-planning': () =>
    path('M34 57H90M127 57H145V26H164M145 57V89H164') +
    circle(32, 57, 12, 'blue') +
    path('M108 33L132 57 108 81 84 57Z', 'amber') +
    rect(164, 14, 33, 24, 'green') +
    rect(164, 77, 33, 24, 'purple'),
  subagent: () =>
    path('M40 58L109 25 176 58 109 92ZM40 58H176') +
    circle(40, 58, 16, 'blue') +
    circle(109, 25, 13, 'green') +
    circle(109, 92, 13, 'amber') +
    circle(176, 58, 16, 'purple'),
  'agent-evaluation': () =>
    page(80, 19, 'blue') + circle(137, 79, 21, 'green') + path('M126 78l8 9 16-17'),
  rsi: () =>
    path('M69 73C32 35 100 12 149 30Q188 48 156 74L156 62M156 74H168') +
    rect(46, 68, 43, 29, 'blue') +
    rect(132, 68, 43, 29, 'amber') +
    path('M89 83H132'),
};
export function plate(id: string): string {
  if (!Object.hasOwn(covers, id)) throw new Error(`Missing cover: ${id}`);
  return covers[id]();
}
