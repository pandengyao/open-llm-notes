// Numerical examples in the articles. Null denotes an unavailable or masked slot.
export interface Trace {
  kind: 'grid' | 'flow' | 'bars';
  values: (number | string | null)[][];
  columnRoles?: ('key' | 'value' | 'total')[];
  highlight?: number[][];
  scales?: number[];
}

export const traces = {
  "tokenizer": {kind: "flow", values: [["abc", "ab · c", "8, 3"], ["abc", "a · bc", "1, 6"]], highlight: [[1], [1]]},
  "embedding": {kind: "grid", values: [[2, 1, -2], [0, 3, 1], [2, -2, 5]], highlight: [[0], [], [0]]},
  "vit": {kind: "flow", values: [["4 × 6", "2 × 3", 36], ["8 × 12", "4 × 6", 576]], highlight: [[1], [2]]},
  "position-encoding": {kind: "grid", values: [["(1,0)", "(−1,2)", "(3,1)", -1], ["(2,1)", "(−2,−1)", "(−1,3)", -1], ["(2,0)", "(−2,−1)", "(3,1)", -7]], highlight: [[3], [3], []]},
  "attention": {kind: "grid", values: [[1, null, null, null], [1, 2, null, null], [1, 2, 4, null], [3, 1, 2, 5]], highlight: [[], [], [0, 1, 2], []]},
  "attention-scaling": {kind: "bars", values: [[0.0159, 0.1173, 0.8668], [0.0159, 0.1173, 0.8668], [0.09, 0.2447, 0.6652]], scales: [1, 1, 1]},
  "attention-sink": {kind: "bars", values: [[4, 2], [2, 1], [2, 0.5]]},
  "mha": {kind: "flow", values: [["3 : 1", "¾, ¼", "3, 1"], ["1 : 4", "⅕, ⅘", "0, 3"]]},
  "kv-sharing": {kind: "flow", values: [["A", "3 : 1", 3], ["A", "1 : 3", 5], ["B", "2 : 1", 1], ["B", "1 : 4", 3.8]], highlight: [[0], [0], [], []]},
  "mla-example": {kind: "grid", values: [["(1,2)", "(1,2,3)", 8], ["(3,−1)", "(3,−1,2)", 10]]},
  "swa": {kind: "grid", values: [[null, null, null, null, null, null, 7], [null, null, null, null, 5, 6, 7], [null, null, 3, 4, 5, 6, 7]], highlight: [[6], [4], [2]]},
  "sparse-compressed": {kind: "grid", values: [["9, 1", "7, 6", "2, 4"], [5, 6.5, 3], ["1", "3, 4", null]], highlight: [[0], [1], []]},
  "linear-attention": {kind: "bars", values: [[2, 2], [1, 1], [1.6, 2]]},
  "swiglu": {kind: "flow", values: [["ln 2", "0.4621", "1.3863"], ["−ln 2", "−0.2310", "0.4621"]]},
  "moe": {kind: "grid", values: [[0.75, 0.25, null, null], [null, 0.6, 0.4, null], [null, 0.2, null, 0.8], [1, 3, 1, 1]], highlight: [[1], [1], [1], [1]]},
  "moe-routing": {kind: "grid", values: [[0.8, 0.6, 0.4], [0, -0.15, 0.2], [0.8, 0.45, 0.6], ["2/3", null, "1/3"]], highlight: [[0, 1], [], [0, 2], [0, 2]]},
  "ngram-embedding": {kind: "grid", values: [["(2,3)", 2, 6], ["(3,1)", 2, 2]], highlight: [[1], [1]]},
  "residual": {kind: "bars", values: [[2, -3], [-2, -1.5], [0, -4.5]]},
  "rmsnorm": {kind: "bars", values: [[1, 2, 2], [-0.667, 0.333, 0.333], [0.577, 1.155, 1.155], [0.577, 2.309, 0.577]]},
  "hyper-connections": {kind: "bars", values: [[3, 1], [2.8, 2.6], [2.5, 1.5]]},
  "qk-norm": {kind: "bars", values: [[2, 1], [6, 3], [1.789, 0.894], [1.789, 3.578]]},
  "lm-head": {kind: "bars", values: [[3, 2, -1], [1, 2, -1]]},
  "sampling": {kind: "bars", values: [[0.571, 0.286, 0.143], [0.762, 0.19, 0.048], [1, 0, 0], [0.8, 0.2, 0]], scales: [1, 1, 1]},
  "mtp": {kind: "grid", values: [["A", "B", "C", "D", "E"], ["B", "C", "D", "E", null], ["C", "D", "E", null, null]], highlight: [[], [1], [1]]},
  "continuous-batching": {kind: "grid", values: [["A", null, null, null, "C", "C"], ["B", "B", "B", "B", null, null], ["A", "C", "C", null, null, null], ["B", "B", "B", "B", null, null]], highlight: [[], [], [1, 2], []]},
  "chunked-prefill": {kind: "bars", values: [[3, 5, 0], [2, 6, 0], [4, 2, 2]], scales: [8, 8, 8]},
  "pd-disaggregation": {kind: "bars", values: [[18, 0, 0], [6, 2, 8], [6, 2, 16]]},
  "expert-parallel": {kind: "flow", values: [["P₀", "P₀ · E₁", "P₀"], ["P₀", "P₁ · E₃", "P₀"], ["P₀", "P₁ · E₃", "P₀"], ["P₀", "P₁ · E₄", "P₀"]], highlight: [[], [1], [1], [1]]},
  "kv-cache": {kind: "bars", columnRoles: ['key', 'value', 'total'], values: [[48, 48, 192], [64, 64, 256], [16, 16, 64]]},
  "paged-attention": {kind: "grid", values: [[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, null, null]], highlight: [[], [3], [0]]},
  "radix-attention": {kind: "grid", values: [[3, 8, 2, 7, 6, 4], [3, 8, 2, 9, 6, 4], [3, 8, 2, null, null, null]], highlight: [[3], [3], [0, 1, 2]]},
  "hicache": {kind: "bars", values: [[2.32, 0.96], [3.28, 3.84], [4.56, 7.68]]},
  "flash-attention": {kind: "bars", values: [[1.5, 4.5], [0.75, 2.25], [1.75, 2.75], [2.5, 5]]},
  "speculative-decoding": {kind: "bars", values: [[0.5, 0.3, 0.15, 0.05], [0.2, 0.25, 0.35, 0.2], [0.2, 0.25, 0.15, 0.05], [0, 0, 0.2, 0.15]], scales: [0.5, 0.5, 0.5, 0.5]},
  "quantization": {kind: "bars", values: [[0.26, -0.6, 1.1, 6], [0, 0, 2, 6], [0.2, -0.6, 2, 6]]},
  "gptq": {kind: "bars", values: [[0.3, 0.35], [0, 0], [0, 0.8], [0, 1]]},
  "awq": {kind: "bars", values: [[0, 3, 3], [2, 3, 5], [2, 2.667, 4.667]]},
  "smoothquant": {kind: "bars", values: [[9, 3, -6, 6], [12, 0, -8, 4], [9, 3, -6, 6]]},
  "qat": {kind: "grid", values: [[0.31, 0.25, 0.125], [0.35, 0.25, 0.125], [0.39, 0.5, 0.03125], [0.41, 0.5, 0.03125]]},
  "sft": {kind: "grid", values: [["P₁", "P₂", "A₁", "A₂", "EOS"], ["P₂", "A₁", "A₂", "EOS", null], [0, 1, 1, 1, null], [null, "1/2", "1/4", "1/8", null]], highlight: [[], [1], [1, 2, 3], []]},
  "dpo": {kind: "bars", values: [[0.4, 0.2, 0.4], [0.4, 0.2, 0.4], [0.3, 0.1, 0.6]], scales: [1, 1, 1]},
  "grpo": {kind: "bars", values: [[0, -1.265, 0.6, -1.012], [1, -0.632, 1.4, -0.885], [3, 0.632, 0.7, 0.443], [4, 1.265, 1.5, 1.518]], scales: [4, 1.3, 1.5, 1.55]},
  "distillation": {kind: "bars", values: [[0.571, 0.286, 0.143], [0.571, 0.143, 0.286], [0, -0.143, 0.143]]},
  "vlm": {kind: "bars", values: [[24, 6, 9], [48, 12, 15]]},
  "omni": {kind: "bars", values: [[8, 50, 58], [4, 10, 14]]},
  "serving-metrics": {kind: "bars", values: [[40, 20, 20], [50, 20, 50], [70, 15, 15]]},
  "parallelism": {kind: "bars", values: [[-1, 5, -1], [5, 4, -1], [4, 9, -2]]},
  "pipeline-steps": {kind: "grid", values: [[1, 2, 3, 4, null, null], [null, 1, 2, 3, 4, null], [null, null, 1, 2, 3, 4]]},
  "training-memory": {kind: "bars", values: [[24, 24, 144, 192], [24, 24, 36, 84], [24, 6, 36, 66], [6, 6, 36, 48]]},
  "reward-model": {kind: "bars", values: [[1.099, 0, 0.75], [6.099, 5, 0.75], [3, 1, 0.881]], scales: [6.2, 6.2, 1]},
  "ppo-gae": {kind: "bars", values: [[0, 2, 1, 0.25, 2.25], [-1, 3, -3, -1.5, 1.5], [4, 1, 3, 3, 4]]},
  "rloo": {kind: "bars", values: [[0, 2.667, -2, -2.667], [1, 2.333, -1, -1.333], [3, 1.667, 1, 1.333], [4, 1.333, 2, 2.667]]},
  "rlvr-prm": {kind: "bars", values: [[1, 0.432, 0.6, 0.432], [1, 0.392, 0.7, 0.392], [0, 0.729, 0.9, 0]]},
  "agent-rl": {kind: "bars", values: [[-1, 0.5, 3], [-1, 3, 2], [8, 8, 4]], scales: [8, 8, 4]},
  "on-policy-distillation": {kind: "bars", values: [[0.2231, 0.1674, 0.0558], [1.7578, 0.4394, 1.3183]]},
} satisfies Record<string, Trace>;

export type TraceId = keyof typeof traces;
