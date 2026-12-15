// Text for src/components/widgets/MropeIds.svelte (1D RoPE against M-RoPE position indices for an image between two
// pieces of text, following Qwen2-VL). The words before and after the image are part of the text.
import { widgetText } from '../widget-text';

const zh = {
  before: ['图里'],
  after: ['有', '什么'],
  direction: (below: boolean) => (below ? '正下方' : '正上方'),
  modesLabel: '图像 token 的位置索引怎么给',
  modes: { flat: '一维 RoPE：按行排成一串', m: 'M-RoPE：时间、行、列各一个位置索引' },
  widthsLabel: '图有几列',
  widthsLead: '图宽',
  columns: (w: number) => `${w} 列`,
  imageLabel: '图像 token，点一块选中',
  stats: {
    gap: { k: (dir: string) => `选中的块和${dir}那块，索引差多少`, k2: (flat: boolean, w: number) => (flat ? `图上只隔 1 行，索引却隔了 ${w}：正好是图宽` : '只有“行”那个索引差 1，和图多宽无关') },
    next: { k: (word: string) => `图后第一个字“${word}”的索引`, k2: (flat: boolean, h: number, w: number) => (flat ? `图占了 ${h * w} 个位置` : `图只占 max(${h}, ${w}) = ${Math.max(h, w)} 个位置`) },
  },
  states: {
    flat: (w: number) => `按行展开以后，左右相邻的块索引差 1，上下相邻的块差 ${w}，而一行的最后一块和下一行的第一块也只差 1，可它们在图上横跨几乎整行，并不相邻。索引的远近和图上的远近对不上。`,
    m: '每块有三个位置索引：时间（一张图里都一样）、第几行、第几列。上下相邻只差行号，左右相邻只差列号，换一个图宽也不变。文字的三个位置索引相同，退回普通 RoPE。',
  },
  caption: '位置索引的规则按 Qwen2-VL 论文 §2.1 和 transformers 里 Qwen2-VL 的 get_rope_index：一格是 2×2 个图像块合并成的一个 token，图片内容是示意；图像前后的 vision_start、vision_end 两个特殊 token 省略了。M-RoPE 下图后的文字从“图开始的索引 + max(行数, 列数)”接着编，所以三个索引都比图里最大的行号、列号大。',
};

export const mropeIdsText = widgetText('MropeIds', { zh });
