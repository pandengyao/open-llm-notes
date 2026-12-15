// Text for src/components/widgets/FlashIo.svelte (memory traffic of standard and tiled attention for one head and one
// forward pass, as the q block size Br changes). The formulas stay in the component.
import { widgetText } from '../widget-text';

const zh = {
  brLabel: '一块 q 有多少行',
  br: '一块 q 有几行（Br）',
  flowLabel: '分块实现处理一块 Q 的数据流',
  // Each step: a bold heading, then what happens
  flow: {
    load: { h: '显存 → 片上', t: (br: number) => `读入 ${br} 行 Q` },
    compute: { h: '在片上算', t: '逐块从显存读 K、V，更新在线 softmax 的统计量和输出累积量' },
    store: { h: '片上 → 显存', t: '扫完整份 K、V 后写回这块 O' },
  },
  chartLabel: (std: string, blk: string) => `一个头一次前向的显存读写：标准实现 ${std}，分块实现 ${blk}`,
  std: '标准实现',
  tiled: '分块实现',
  legend: { std: '标准：S、P 写进显存再读回（4N²）', kv: '分块：K、V 每个 q 块重读一遍', qo: '标准读 Q、K、V、写 O；分块只读 Q、写 O' },
  stats: {
    ratio: { k: '分块实现的读写量，相对标准实现', k2: 'N 换成 1K 或 64K，这个比值几乎不变：两边都随 N² 增长' },
    passes: { v: (n: string) => `${n} 遍`, k: '全部 K、V 要从显存读几遍', k2: (n: string, br: number) => `N ÷ Br = ${n} ÷ ${br}；块越大，遍数越少，片上要放的也越多` },
  },
  states: {
    small: (br: number, passes: number) => `每块只有 ${br} 行 q，K、V 要读 ${passes} 遍，读的反而比标准实现多。只分块、块又太小，搬运省不下来。`,
    b64: 'Br = 64 = d / 2 时打平：N×N 的表不写了，可 K、V 重读 256 遍，读写的总量和标准实现差不多。',
    b128: 'Br = d = 128 时，K、V 重读的量正好是 2N²，只有标准实现 4N² 的一半。FA2 常用的块就是 64 或 128 行。',
    b256: 'Br = 256：K、V 只读 64 遍，读写降到约四分之一。代价是片上要同时放下更大的 q 块和分数块，块大小受片上存储限制。',
  },
  // The script path sits between the two parts, set as code in the component
  caption: ['一个注意力头、一次前向，N = 16K，d = 128，BF16，按 FA2 的循环顺序（外层取一块 q，内层扫全部 K、V）。只算主导项：不算 m、ℓ 统计量和掩码，也不算 L2 缓存命中。真实 GPU 上同时运行的块读的是同一份 K、V，有一部分会命中缓存，所以这里分块那一侧偏多；标准实现在框架里还要单独做 mask、dropout，这里那一侧偏少。数值见 ', '。'],
};

export const flashIoText = widgetText('FlashIo', { zh });
