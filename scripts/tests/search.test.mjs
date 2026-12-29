import assert from 'node:assert/strict';
import test from 'node:test';
import { entries } from '../../src/data/catalog.ts';
import { searchRank } from '../../src/lib/search.ts';

function results(query) {
  return entries
    .map((e) => ({
      id: e.id,
      rank: searchRank(
        query,
        [e.title, e.nav, e.id, ...e.aliases, ...e.keywords],
        [e.sectionTitle, e.groupTitle],
      ),
    }))
    .filter((e) => e.rank >= 0)
    .sort((a, b) => a.rank - b.rank)
    .map((e) => e.id);
}

test('empty queries show nothing; direct titles and aliases outrank broad groups', () => {
  for (const q of ['', '  ', '　', '\t  ']) assert.deepEqual(results(q), []);
  for (const q of ['KV', 'k-v', 'K V', 'ＫＶ']) {
    assert.deepEqual(results(q), ['kv-cache', 'kv-sharing', 'radix-attention']);
  }
  for (const q of ['kv cache', 'KVCache', 'kv-cache']) assert.equal(results(q)[0], 'kv-cache');
  assert.equal(results('工具调用')[0], 'function-calling');
  assert.deepEqual(results('多模态'), ['vlm', 'omni']);
  for (const [query, id] of [
    ['MHA', 'attention'],
    ['ViT', 'vlm'],
    ['VLM', 'vlm'],
    ['Omni', 'omni'],
    ['MoE', 'moe'],
    ['moe-routing', 'moe'],
    ['QK-Norm', 'rmsnorm'],
    ['QK Norm', 'rmsnorm'],
    ['qknorm', 'rmsnorm'],
    ['GRPO', 'rloo'],
  ])
    assert.equal(results(query)[0], id);
});

test('in-title queries can span words inside one field but not join unrelated words or fields', () => {
  for (const [query, id] of [
    ['V4.1 Flash', 'deepseek-v4.1-flash'],
    ['V4.1-Flash', 'deepseek-v4.1-flash'],
    ['K3.1 Pro', 'kimi-k3.1-pro'],
    ['35B-A3B', 'qwen4-35b-a3b'],
    ['多 token 预测', 'mtp'],
    ['多token预测', 'mtp'],
    ['从 ViT 到图文融合', 'vlm'],
    ['DeepSeek V4.1', 'deepseek-v4.1-flash'],
    ['语言模型', 'vlm'],
  ])
    assert.deepEqual(results(query), [id], query);
  assert.equal(searchRank('kv', ['DeepSeek-V4.1-Flash'], []), -1);
  assert.equal(searchRank('kv', ['K', 'V'], []), -1);
  assert.equal(searchRank('clip notes', ['clip'], ['notes']), -1);
});

test('slugs, planned labels and former names lead to the same topic', () => {
  for (const e of entries) {
    for (const term of [e.title, e.nav, e.id, ...e.aliases]) assert.equal(results(term)[0], e.id, term);
  }
  for (const [term, id] of [
    ['前向传播', 'transformer'],
    ['注意力', 'attention'],
    ['长上下文', 'position-encoding'],
    ['全模态模型：视觉、语音与文本', 'omni'],
    ['Agentic RL', 'agent-rl'],
    ['Agent', 'agent-loop'],
    ['子智能体协作', 'subagent'],
    ['Subagent 与多智能体协作', 'subagent'],
    ['多智能体协作', 'subagent'],
  ])
    assert.equal(results(term)[0], id, term);
});
