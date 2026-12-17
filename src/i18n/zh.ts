// UI strings. Components never hard-code text; they read it from here so every locale stays in sync.
export default {
  siteTitle: 'Open LLM Notes',
  siteTagline: '开源大模型笔记：从 Transformer 结构到推理系统和后训练，以张量图解、手算示例和开源模型配置解释设计取舍。',
  predictPrompt: '先猜一猜',
  reset: '再猜一次',
  nav: {
    models: '热门模型',
    structure: '模型结构',
    systems: '工程实现',
    'post-training': '后训练',
  },
  modelDirectory: {
    featured: '精选模型',
    archive: '按架构浏览',
    compare: '并排比较',
    views: '模型浏览方式',
    question: '不同模型把哪些层用来读取前文？',
    inspect: '点图例，查看对应的层。',
    positions: (ids: number[], blocks: boolean) => {
      const unit = blocks ? '个上下文块' : '层';
      const all = ids.join('、');
      const range = ids.at(-1)! - ids[0] === ids.length - 1;
      const short = ids.length <= 5 ? all : range ? `${ids[0]}–${ids.at(-1)}` : `${ids.slice(0, 3).join('、')} … ${ids.at(-1)}`;
      const line = (list: string) => `第 ${list} ${unit}，共 ${ids.length} ${unit}。`;
      return { short: line(short), full: line(all) };
    },
    groups: '按注意力类型浏览',
    key: '每格一层，半高表示纯窗口层。',
    guide: '各行从左到右共用同一尺度，循环层按存储的权重计数。',
    created: 'Hugging Face 仓库创建月份，并非发布日期',
    loop: (stored: number, runs: number) => `${stored} 层权重 · 执行 ${runs} 层`,
    count: (n: number) => `${n} 层`,
    experts: (n: number, k: number) => `MoE · ${n} 选 ${k}`,
    dense: '稠密 FFN',
    jump: '按架构查找',
    jumpLabel: '按架构查找，跳到第一个注意力分组',
  },
  shell: {
    searchNotes: '搜笔记和模型',
    skip: '跳到正文',
    homeLabel: 'Open LLM Notes 首页',
    navLabel: '入口',
    githubLabel: 'GitHub 仓库',
    themeLabel: '切换深浅色',
    langLabel: '切换到英文',
    langText: 'EN',
    knowledge: '知识目录',
    tocLabel: '本页目录',
    outline: '本页内容',
    outlineCurrent: '本页目录，当前章节：',
    outlineTop: '本页开头',
    toTop: '回到顶部',
    closeSidebar: '关闭知识目录',
    expandSidebar: '展开知识目录',
    collapseSidebar: '收起知识目录',
    resizeLabel: '调整知识目录宽度',
    resizeHint: '拖动调整宽度，双击恢复默认',
    footerData: '模型数据来自 Hugging Face 上的公开配置文件。',
    footerJoin: '在 GitHub 上参与',
    contribute: '参与改进',
  },
  article: {
    tableRegion: '对照表',
    tableHint: (columns: number) => `左右滑动查看全部 ${columns} 列`,
    figureHint: '左右滑动查看完整图',
    formulaHint: '左右滑动查看完整公式',
    presetHint: '左右滑动查看更多',
    // Old URL of a component now explained inside a merged article (src/data/articles.ts)
    movedTitle: (name: string) => `${name} 的讲解已并入新文章`,
    movedBody: (name: string) => `${name} 现在和相关做法放在同一篇文章里讲。正在跳转到：`,
    sectionEssence: '本质',
  },
} as const;
