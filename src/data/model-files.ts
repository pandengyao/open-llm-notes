// A Chinese reference under Models, not a model, a fifth family or a component.
export const guide = {
  id: 'model-files',
  title: '读懂模型仓库',
  path: 'models/files/',
  status: 'TODO',
  question: 'Qwen3-0.6B 关闭思考后，为什么输入反而多了 4 个 token？',
};

export const fileSections = [
  { id: 'readme', files: ['README.md'], question: '同样是 0.6B，哪一版做过后训练？' },
  { id: 'config', files: ['config.json'], question: '隐藏宽度是 1024，为什么 16 个查询头各有 128 维？' },
  { id: 'chat', files: ['tokenizer_config.json'], question: '关闭思考时，模板给助手写了什么？' },
  { id: 'generation', files: ['generation_config.json'], question: '切换思考模式，会自动切换采样参数吗？' },
  { id: 'tokens', files: ['tokenizer.json'], question: '只留 tokenizer.json，还能分词吗？' },
  { id: 'vocabulary', files: ['vocab.json', 'merges.txt'], question: '词表里有的词，为什么不一定切得出来？' },
  { id: 'weights', files: ['model.safetensors'], question: '读入“苹果”和预测“苹果”，为什么用同一行权重？' },
  { id: 'notes', files: ['LICENSE', '.gitattributes'], question: '模型许可和 Git 文件规则在哪里看？' },
] as const;

export const examples = [
  { id: 'layers', key: 'qwen4', label: 'Qwen4 的第 4 层', question: '第 4 层写着 full_attention，就一定读完前文吗？', profile: true },
  { id: 'shards', key: 'deep', label: 'DeepSeek-V3 的分片索引', question: '如何按张量名查找权重分片？', profile: false },
] as const;

// Match a profile's pinned URL in both directions. A related Base checkpoint
// or a different revision of the same repository is not the example.
export function guideExample(config: string | undefined, sources: Record<string, { repo: string; sha: string }>) {
  return examples.find(({ key }) => {
    const source = sources[key];
    return source && config === `https://huggingface.co/${source.repo}/blob/${source.sha}/config.json`;
  });
}

// A pending reference is discoverable only on an explicit lookup. Keep the
// normal article index and the default search suggestions separate from it.
export function guideLookup(query: string) {
  const q = query.trim().toLowerCase();
  if (q === guide.title || q === '模型仓库') return { id: '', question: guide.question };
  if (q === 'model.safetensors.index.json') return examples.find(e => e.id === 'shards');
  return fileSections.find(section => section.files.some(name => name.toLowerCase() === q));
}
