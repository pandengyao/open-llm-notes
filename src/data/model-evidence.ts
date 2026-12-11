import configs from './model-config-evidence.json';
import type { Model } from './models';

interface ConfigEvidence {
  revision: string;
  vocab: number;
  keyDim: number;
  valueDim: number;
  globalHeads?: number;
  globalDim?: number;
  blockCount?: number;
  mlaHeads?: number;
  mlaKeyDim?: number;
  mlaValueDim?: number;
  ffn?: {
    activation: string;
    denseDim?: number;
    expertDim?: number;
    matrices?: number;
    latentDim?: number;
    sharedDim?: number;
    expertLayers?: number;
    trailingDenseLayers?: number;
    routers?: number;
    sharedGate?: boolean;
    note?: string;
  };
}

interface Params {
  total: number; // billions of parameters, at the publisher's rounding precision
  scope?: string;
  active?: string;
  source?: string;
  exactCount?: number;  // unrounded value recomputed from tensor shapes
}

// Prefer pinned-revision model cards or reports; the two DSA entries are recomputed from code, config and the tensor index.
const parameters: Partial<Record<string, Params>> = {
  'qwen3-0.6b': { total: 0.6 },
  'deepseek-v3': { total: 671, scope: '主模型，不含 14 B MTP', active: '37 B / token' },
  'deepseek-v3.2': { total: 671.9, scope: '语言主干，MTP 和量化辅助张量另计', active: '约 37.5 B / token', exactCount: 671877929216, source: 'https://huggingface.co/deepseek-ai/DeepSeek-V3.2/blob/a7e62ac04ecb2c0a54d736dc46601c5606cf10a6/model.safetensors.index.json' },
  'deepseek-v4-pro': { total: 1600, scope: '主干口径', active: '49 B / token', source: 'https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash/blob/314113f8a7dadb388215396ba5fbee2c610a04d6/README.md#base-model' },
  'deepseek-v4.1-flash': { total: 552, scope: '主干口径', active: '预填充 8 B；解码 16 B' },
  'gpt-oss-120b': { total: 117, active: '5.1 B / token' },
  'gemma-4-31b': { total: 30.7 },
  'inkling-2-mini': { total: 26.4, active: '3.4 B；循环执行后等效 5.4 B' },
  'qwen3.8-27b': { total: 27, scope: '语言模型' },
  'qwen3.8-flash-next': { total: 125, scope: '语言主干，另有 51 B N-gram 嵌入和 4 B MTP', active: '6 B / token' },
  'glm-5.3': { total: 743.4, scope: '语言主干，MTP 和量化辅助张量另计', active: '约 40.3 B / token', exactCount: 743377000704, source: 'https://huggingface.co/zai-org/GLM-5.3/blob/ba32f8c19c8738e2c57c71798c601d477a7bf844/model.safetensors.index.json' },
  'glm-5.3-flash': { total: 320, active: '18 B / token' },
  'kimi-k3.1-pro': { total: 2800, active: '104 B / token' },
  'mistral-large-4': { total: 1000, active: '约 49 B；含词嵌入和输出层约 52 B' },
  'nemotron-3-ultra': { total: 550, active: '55 B / token' },
  'minimax-m3.1-flash': { total: 428, active: '23 B / token' },
  'mimo-v2.6-pro': { total: 1020, active: '42 B / token' },
  'step-5-preview': { total: 600, active: '27 B / token' },
  hy4: { total: 770, scope: '语言主干，不含 ViT、适配器和 DFly2', active: '文本 49 B / token' },
  'ernie-5.5-flash-preview': { total: 280, active: '14 B / token' },
  'qwen4-35b-a3b': { total: 35, scope: '语言主干，另有 20 B N-gram 嵌入和 2 B MTP', active: '3 B / token' },
  'amazon-ergo': { total: 1100, active: '55 B / token' },
};

const catalog: Partial<Record<string, ConfigEvidence>> = configs;

export function modelEvidence(model: Model) {
  const snapshot = catalog[model.id];
  if (!snapshot) return null;
  const config = model.configUrl.replace('/blob/main/', `/blob/${snapshot.revision}/`);
  const card = config.replace(/config\.json$/, 'README.md');
  return { ...snapshot, config, card, params: parameters[model.id] };
}
