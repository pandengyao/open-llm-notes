// A Chinese reference under Models, not a model, a fifth family or a component.
export const guide = {
  id: 'model-files',
  title: '读懂模型仓库',
  path: 'models/files/',
  status: 'TODO',
  question: '只想给一句话分词，需要下载模型权重吗？',
};

export const fileSections = [
  { id: 'tokens', files: ['tokenizer.json'], question: '只留 tokenizer.json，还能分词吗？' },
  { id: 'vocabulary', files: ['vocab.json', 'merges.txt'], question: '词表和合并规则为什么各有两份？' },
  { id: 'chat', files: ['tokenizer_config.json'], question: '同一句话，放进对话里多了什么？' },
  { id: 'config', files: ['config.json'], question: '有了层数和宽度，模型代码在哪儿？' },
  { id: 'weights', files: ['model.safetensors'], question: '怎样找到“苹果”的那一行？' },
  { id: 'generation', files: ['generation_config.json'], question: '生成时，到哪里查停止条件？' },
  { id: 'notes', files: ['README.md', 'LICENSE', '.gitattributes'], question: '其余三个文件谁会读？' },
] as const;

export const examples = [
  { id: 'layers', key: 'qwen4', label: 'Qwen4 的层类型', question: '写着 full_attention，怎么是 QSA？' },
  { id: 'shards', key: 'deep', label: 'DeepSeek-V3 的分片索引', question: '输出层的权重在最后一个分片吗？' },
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
