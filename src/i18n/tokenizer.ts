// Text for the tokenizer page's figures (TkFigure.astro) and its interactive workbench
// (widgets/tokenizer/TokenizerWorkbench.svelte). Layout, colors and data stay in the components;
// only the words live here, so a second locale changes text without touching the drawing.
// Numbers, token strings, byte values and IDs are language-neutral and are passed in, never translated.
import type { Locale } from './index';

const zh = {
  figures: {
    vocabulary: {
      replay: '用 Python 验证两种切分与规则换序', setup: '安装 tokenizers==0.23.2，在当前目录放入这个版本的',
    },
    fig1: {
      aria: '同一分词器，加上“我”前后的切分和 token ID',
    },
    fig2: {
      expand: '展开整句的切分',
      rows: { bytes: '按字节', chars: '按字符', words: '按词（示例）', bpe: 'BPE' },
      count: (n: number): [string, string] => [String(n), ' 个 token'],
      vocab: (v: string) => `词表 ${v}`,
      charsVocab: '取决于收录范围',
      wordsVocab: '取决于选词',
    },
    fig3: {
      char: '字符',
      bytes: 'UTF-8 字节',
      count: '字节数',
      unit: (n: number) => `${n} 个字节`,
    },
    fig4: {
      corpus: '训练语料与词频', round: '轮', pair: '相邻符号对', joined: '合并后', left: '剩余符号数',
      foot: (total: number, pairs: string[], count: number, left: number) => `起始共 ${total} 个符号。首轮 ${pairs.join(' 和 ')} 各出现 ${count} 次。本例按符号对的字典序选 ${pairs[0]}，合并后剩 ${left} 个符号。`,
    },
    fig5: {
      toyTitle: (word: string, n: number) => `${word} · 图 4 学到的 ${n} 条规则`,
      longTitle: (word: string) => `${word} · Qwen3-0.6B 的规则`,
      start: '起点', step: (n: number) => `已合并 ${n} 次`, useRule: (rank: number) => `规则 ${rank}`,
      fresh: '新合成：', newHint: '每列对应一个输入字符，␣ 表示空格。底色标出最终归属，粗框标出与上一行相比新合成的符号。',
    },
    chat: {
      roles: { boundary: '消息边界', role: '角色', content: '正文', newline: '换行', thinking: '思考标记' },
      template: '查看模板输出', pieces: '查看词表中的原始符号', special: '特殊 token',
    },
    fig6: {
      source: '预切分词', output: '合并结果与 token ID',
      bytes: (n: number) => `${n} 字节`,
    },
    fig7: {
      aria: (from: number, to: number) => `token 数随可用规则条数变化：从 ${from} 个字节降到 ${to} 个 token`,
      yTitle: 'token 数',
      xTitle: '可用的规则条数（对数刻度）',
      start: (n: number) => `开放第 1 条：${n}`,
      end: (rules: string, n: number) => `全部 ${rules} 条：${n}`,
      foot: (n: number) => `零规则基线：${n} 个字节符号（不在对数轴上）。`,
    },
    fig8: {
      matrix: (rows: string, dim: string) => `嵌入矩阵　${rows} 行 × ${dim} 列`,
      row: (id: string) => `第 ${id} 行`,
      foot: '图中取句首的 4 个 token，分别显示对应行的前 16 维真实权重。色深表示数值的绝对值，四行共用同一尺度。',
    },
    fig9: {
      groups: { space: '空格', digits: '数字', rare: '生僻字', word: '单词' },
    },
  },
  workbench: {
    region: '交互分词实验',
    question: ['多一个字，会多', '一个 token', ' 吗？'],
    prefix: (value: string) => `「${value}」后面，接什么好？`,
    restart: '重来', resume: '回到补字实验',
    baseline: '原句',
    extended: (value: string) => `加上「${value}」`,
    mapping: '看字符映射',
    retokenized: '这里重新切分补全后的整句。模型逐个生成 token 时，已经生成的 ID 不会被改写。',
    change: (n: number, before: string, after: string) => before
      ? `重新分词后共 ${n} 个 token，「${before}」变成了「${after}」。`
      : `原句的切分不变，末尾多了「${after}」，共 ${n} 个 token。`,
    input: '自由输入', newline: 'Shift + Enter 换行',
    contrast: ['喜欢吃苹果', '我喜欢吃苹果'], template: '对话模板',
    tokens: (n: number) => `${n} 个 token`,
    editing: '编辑中 · 保留上次结果',
    tooLong: '请输入 128 个 UTF-8 字节以内的文本。已保留上次结果。',
    running: '正在分词 · 保留上次结果',
    failed: '加载失败。可重试分词，或直接点选预设。',
    submit: '分词',
    presets: '试用预设',
    presetLabels: ['短语', '多字合一', '句子边界', '正则预切分', '中英混合', '生僻字', '英文子词'],
    charsUnit: (_n: number) => '个字符',
    tokensUnit: (_n: number) => '个 token',
    model: 'Qwen3 · BPE',
    mapRegion: '字符到 token 的映射，长图可横向滚动',
    original: '分词结果对应的原文',
    pick: '选择 token 查看字节',
    tokenLabel: (text: string, id: number, boundary: boolean) => `${boundary ? '预切分边界后，' : ''}${text}，ID ${id}`,
    legendTokens: '色块为 token · 下方为 ID',
    legendScroll: '横滑看完整序列 →',
    legendBoundary: '虚线为预切分边界',
    legendPick: '点色块查看字节',
    empty: '输入为空。',
    normalized: '字节范围以 NFC 规范化后的文本为准。',
    related: '单独切一下 👋',
    details: 'Token 字节详情',
    unitGraphemes: '字符按显示字素计，一个字素可含多个 Unicode 码点。',
    unitCodePoints: '此浏览器按 Unicode 码点计数。',
    unitAlign: '图上位置按字节对齐，格宽为标签留出空间。',
    tokenId: 'Token ID',
    byteRange: 'UTF-8 字节范围',
    byteList: 'UTF-8 字节',
    ruler: '原文 UTF-8 字节轴',
    pickHint: '点一个片段查看它的字节。',
    noscript: '下表保留了每个示例的真实分词结果。',
  },
};

export type TokenizerText = typeof zh;

const en: TokenizerText = {
  figures: {
    vocabulary: {
      replay: 'Reproduce the round trip and swap two ranks in Python', setup: 'Install tokenizers==0.23.2 and save the pinned file in your working directory:',
    },
    fig1: {
      aria: 'Token spans and IDs before and after prefixing 我',
    },
    fig2: {
      expand: 'Show the complete sentence',
      rows: { bytes: 'Bytes', chars: 'Characters', words: 'Words (illustrative)', bpe: 'BPE' },
      count: (n: number): [string, string] => [String(n), n === 1 ? ' token' : ' tokens'],
      vocab: (v: string) => `vocabulary ${v}`,
      charsVocab: 'depends on coverage',
      wordsVocab: 'depends on word list',
    },
    fig3: {
      char: 'Character',
      bytes: 'UTF-8 bytes',
      count: 'Bytes',
      unit: (n: number) => (n === 1 ? '1 byte' : `${n} bytes`),
    },
    fig4: {
      corpus: 'Training words and frequencies', round: 'Round', pair: 'Pair', joined: 'Result', left: 'Symbols left',
      foot: (total, pairs, count, left) => `Start with ${total} symbols. ${pairs.join(' and ')} each occur ${count} times. This example breaks ties lexicographically, choosing ${pairs[0]} and leaving ${left} symbols.`,
    },
    fig5: {
      toyTitle: (word, n) => `${word} · ${n} rules from Figure 4`, longTitle: word => `${word} · Qwen3-0.6B rules`,
      start: 'Start', step: n => `${n} merges`, useRule: rank => `Rule ${rank}`, fresh: 'New: ',
      newHint: 'One column per input character. ␣ marks a space. Fill groups characters by final token; bold borders mark new merges since the row above.',
    },
    chat: {
      roles: { boundary: 'Boundary', role: 'Role', content: 'Content', newline: 'Line break', thinking: 'Thinking marker' },
      template: 'Show rendered prompt', pieces: 'Show vocabulary symbols', special: 'Special token',
    },
    fig6: {
      source: 'Pre-token', output: 'Tokens and IDs',
      bytes: (n: number) => (n === 1 ? '1 byte' : `${n} bytes`),
    },
    fig7: {
      aria: (from: number, to: number) => `Token count against the number of available rules: from ${from} bytes down to ${to} tokens`,
      yTitle: 'Tokens',
      xTitle: 'Rules available (log scale)',
      start: (n: number) => `1 rule: ${n}`,
      end: (rules: string, n: number) => `all ${rules}: ${n}`,
      foot: (n: number) => `No merges: ${n} byte symbols (outside the log axis).`,
    },
    fig8: {
      matrix: (rows: string, dim: string) => `Embedding matrix: ${rows} rows × ${dim} columns`,
      row: (id: string) => `row ${id}`,
      foot: 'The first 4 tokens of the sentence, each with the first 16 dimensions of its row (real weights). Darker means larger absolute value; all four rows share one scale.',
    },
    fig9: {
      groups: { space: 'Spaces', digits: 'Digits', rare: 'Rare characters', word: 'Words' },
    },
  },
  workbench: {
    region: 'Interactive tokenizer',
    question: ['Does one more character mean ', 'one more token', '?'],
    prefix: value => `What comes after “${value}”?`,
    restart: 'Reset', resume: 'Return to the completion example',
    baseline: 'Original',
    extended: value => `With “${value}”`,
    mapping: 'Character map',
    retokenized: 'This re-encodes the entire edited text. During autoregressive generation the model appends tokens without rewriting earlier IDs.',
    change: (n, before, after) => before
      ? `The new text has ${n} tokens: “${before}” became “${after}”.`
      : `The original tokens stay intact. With “${after}” there are now ${n} tokens.`,
    input: 'Text', newline: 'Shift + Enter for newline',
    contrast: ['喜欢吃苹果', '我喜欢吃苹果'], template: 'Chat prompt',
    tokens: (n: number) => (n === 1 ? '1 token' : `${n} tokens`),
    editing: 'Editing · showing the previous result',
    tooLong: 'Keep the text within 128 UTF-8 bytes. Showing the previous result.',
    running: 'Tokenizing · showing the previous result',
    failed: 'Loading failed. Try again, or pick a preset.',
    submit: 'Tokenize',
    presets: 'Presets',
    presetLabels: ['Phrase', 'Several characters, one token', 'Sentence boundary', 'Regex pre-tokenization', 'Mixed Chinese and English', 'Rare character', 'English subwords'],
    charsUnit: (n: number) => (n === 1 ? 'character' : 'characters'),
    tokensUnit: (n: number) => (n === 1 ? 'token' : 'tokens'),
    model: 'Qwen3 · BPE',
    mapRegion: 'Characters mapped to tokens; scroll sideways for long inputs',
    original: 'The original text behind the tokens',
    pick: 'Choose a token to see its bytes',
    tokenLabel: (text: string, id: number, boundary: boolean) => `${boundary ? 'After a pre-tokenization boundary, ' : ''}${text}, ID ${id}`,
    legendTokens: 'Colored boxes are tokens · IDs below',
    legendScroll: 'Scroll for the full sequence →',
    legendBoundary: 'Dashed lines are pre-tokenization boundaries',
    legendPick: 'Click a box to see its bytes',
    empty: 'The input is empty.',
    normalized: 'Byte ranges refer to the NFC-normalized text.',
    related: 'Tokenize 👋 on its own',
    details: 'Token bytes',
    unitGraphemes: 'Characters are counted as grapheme clusters; one cluster can hold several Unicode code points.',
    unitCodePoints: 'This browser counts Unicode code points.',
    unitAlign: 'Positions follow the bytes; cells are widened to fit their labels.',
    tokenId: 'Token ID',
    byteRange: 'UTF-8 byte range',
    byteList: 'UTF-8 bytes',
    ruler: 'UTF-8 bytes of the input',
    pickHint: 'Click a piece to see its bytes.',
    noscript: 'The list below keeps the real tokenization of each preset.',
  },
};

const text: Record<Locale, TokenizerText> = { zh, en };

export function tokenizerText(locale: Locale = 'zh'): TokenizerText {
  return text[locale];
}
