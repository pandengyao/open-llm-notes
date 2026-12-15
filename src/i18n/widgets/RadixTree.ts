// Text for src/components/widgets/RadixTree.svelte (requests sharing prefixes in SGLang's radix tree: hits, splits and
// eviction). The token lengths stay in the component.
import { widgetText } from '../widget-text';

const zh = {
  // Segments of a request, and the labels of tree nodes that hold several segments
  parts: { sys: '系统提示', docA: '文档 A', q1: '问题 1', a1: '回答 1', q2: '问题 2', docB: '文档 B', q3: '问题 3', follow: '追问', sys2: '另一个系统提示', q4: '问题 4' },
  nodes: { qa1: '问题 1 + 回答 1', b3: '文档 B + 问题 3', s2: '另一提示 + 问题 4', sysAll: '系统提示 + 文档 A + 问题 1 + 回答 1', sysA: '系统提示 + 文档 A' },
  tabs: ['请求 1', '请求 2', '请求 3', '请求 4', '请求 5', '显存满了'],
  notes: [
    '树是空的，4240 个 token 全部要算。算完不丢弃：提示和生成的 300 个 token 的回答都留在树上。没有分叉的一整串只占一个节点，这是基数树（radix tree）和每个 token 一个节点的前缀树（trie）不同的地方。',
    '前 4200 个 token 和请求 1 一样，直接用缓存，只算“问题 2”这 35 个。原来那个节点只有前一段相同，于是在“问题”之前拆成两段，下面长出两个分支。拆节点只改树的记录，缓存本身不需要移动。',
    '只有系统提示相同，命中 1200 个，文档 B 和问题 3 的 2550 个要重新算。“系统提示 + 文档 A”这个节点又被拆开一次。',
    '请求 1 那段对话的第二轮：上一轮的提示和模型的回答都在树上，4570 个 token 里命中 4540 个，只算新的追问。多轮对话正是前缀复用节省最多的场景。',
    '开头就不一样，一个 token 也没命中，从根上长出一个新分支。前缀缓存只认从第一个 token 开始的相同部分：中间有一段相同也用不上，因为那段的 K、V 取决于它前面的所有 token。',
    '要给新请求腾地方时，先淘汰最久没用过的叶子。这里是“问题 2”，上次用到还是请求 2。先删叶子，共同的祖先（系统提示、文档 A）还能继续被其他请求复用，等它们自己变成叶子才会被淘汰。正在处理的请求用到的节点不能删。',
  ],
  tokens: (n: string) => `${n} 个 token`,
  stepsLabel: '第几条请求',
  reqLabel: '这条请求的内容',
  req: '这条请求',
  noReq: '没有新请求',
  treeLabel: '前缀树当前的样子',
  legend: { hit: '这次命中（直接用缓存）', fresh: '这次新计算、加入树中', idle: '留在树上，这次没用到', evict: '被淘汰' },
  stats: {
    hit: { k: '这条请求命中的 token', k2: (rest: string | null) => (rest !== null ? `只需预填充 ${rest} 个` : '这一步没有新请求') },
    run: { k: '到这一步累计预填充的 token', k2: (all: string) => `不复用前缀要算 ${all} 个` },
  },
  // The script path sits between the two parts, set as code in the component
  caption: ['示意数据：各段的长度是假设的，树里只画了请求 1 生成的回答（请求 4 是那段对话的下一轮），其余请求的回答省略。一个节点的缓存是这段 token 在每一层的 K、V。计算见 ', '；淘汰规则（先删最久没用的叶子、正在用的节点不删）见 SGLang 论文 §3。'],
};

export const radixTreeText = widgetText('RadixTree', { zh });
