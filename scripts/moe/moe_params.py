# Where MoE parameters live and how many each token uses. Linear layers are counted by hand from config numbers, no framework; used to check the papers' 671B / 37B and 47B / 13B,
# and to supply the same numbers to the interactive figure src/components/widgets/MoeSparse.svelte (which computes them in the browser with the same formulas).
#
# Sources:
# - DeepSeek-V3: config.json (hidden_size 7168, num_hidden_layers 61, first_k_dense_replace 3, intermediate_size 18432,
#   moe_intermediate_size 2048, n_routed_experts 256, n_shared_experts 1, num_experts_per_tok 8, num_attention_heads 128,
#   q_lora_rank 1536, kv_lora_rank 512, qk_nope_head_dim 128, qk_rope_head_dim 64, v_head_dim 128, vocab_size 129280,
#   tie_word_embeddings false); paper arXiv 2412.19437 §4.2 states 671B total params and 37B activated per token (excluding the MTP module);
#   README_WEIGHTS.md in the Hugging Face repo states 36.6B activated (including the 0.9B output head).
# Measurement basis for activated params: the output head scores the whole vocabulary, so all of it counts; the input table is looked up one row per token (7168 values), so the whole table is not counted as activated.
# - Mixtral 8x7B: config.json (hidden_size 4096, intermediate_size 14336, 32 layers, 32 q heads, 8 KV groups, 2 of 8 experts selected, vocab 32000,
#   tie_word_embeddings false); paper arXiv 2401.04088 §1, §2 states 47B sparse params, 13B activated.
# RMSNorm weights are not counted (tens of thousands per layer, negligible).
# Usage: python3 -I moe_params.py

def swiglu(d, dff):
    """Parameters of one SwiGLU FFN: gate and up projections are d×d_ff each, down projection is d_ff×d, no biases."""
    return 3 * d * dff


B = 1e9
print('DeepSeek-V3')
d, L, dense = 7168, 61, 3
dff_dense, dff_exp = 18432, 2048
routed, shared, k = 256, 1, 8
H, q_rank, kv_rank, nope, rope, vdim, vocab = 128, 1536, 512, 128, 64, 128, 129280
moe_layers = L - dense
per_expert = swiglu(d, dff_exp)
# MLA: q is compressed to 1536, then expanded to 128 heads × (128 + 64); kv is compressed to 512, plus a separate 64-dim rope key; then expanded to 128 heads × (128 k + 128 v); output projection
attn_layer = d * q_rank + q_rank * H * (nope + rope) + d * (kv_rank + rope) + kv_rank * H * (nope + vdim) + H * vdim * d
attn = attn_layer * L
dense_ffn = swiglu(d, dff_dense) * dense
router = moe_layers * routed * d          # one 7168 × 256 scoring matrix per MoE layer
head = vocab * d                           # output head: every token scores the whole vocabulary
emb = vocab * d * 2                        # input table + output head, not shared (for the total)
always = attn + dense_ffn + router + head  # parts every token uses (input table is a single-row lookup, not counted)
experts_all = moe_layers * (routed + shared) * per_expert
experts_used = moe_layers * (k + shared) * per_expert
print(f'  one expert (7168 → 2048 → 7168): {per_expert/1e6:.2f}M params')
print(f'  attention (MLA) {attn_layer/1e6:.1f}M per layer, {attn/B:.2f}B over 61 layers; dense FFN in first 3 layers {dense_ffn/B:.2f}B; routers {router/B:.3f}B; input table and output head {head/B:.3f}B each')
print(f'  parts used by every token (including output head, excluding input table): {always/B:.2f}B')
print(f'  experts across 58 MoE layers: {experts_all/B:.1f}B; each token uses {experts_used/B:.2f}B ({k} routed + {shared} shared)')
total = always + (emb - head) + experts_all
print(f'  total (including input table): {total/B:.1f}B (paper: 671B)')
print(f'  activated per token: {(always + experts_used)/B:.1f}B (paper: 37B; weights README: 36.6B, including 0.9B output head)')
print(f'  experts are {experts_all/total*100:.1f}% of total params')
for n in (8, 16, 32, 64, 128, 256, 512):
    tot = always + (emb - head) - router + moe_layers * n * d + moe_layers * (n + shared) * per_expert
    act = always - router + moe_layers * n * d + experts_used
    print(f'  {n:3d} routed experts, 8 selected per token: total params {tot/B:7.1f}B, {act/B:5.2f}B used per token, of which routers {moe_layers*n*d/1e6:6.1f}M')
print(f'  router multiply-adds per token: {routed*d/1e6:.2f}M per layer, {router/1e6:.0f}M over 58 layers; one expert {per_expert/1e6:.1f}M')
print()

print('Mixtral 8x7B')
d, dff, L, vocab = 4096, 14336, 32, 32000
nq, nkv, hd, n_exp, k = 32, 8, 128, 8, 2
per_expert = swiglu(d, dff)
attn = L * (d * nq * hd + 2 * d * nkv * hd + nq * hd * d)
router = L * n_exp * d
emb = vocab * d * 2
print(f'  one expert: {per_expert/1e6:.0f}M params; attention {attn/B:.2f}B; input table + output head {emb/B:.2f}B')
print(f'  total: {(attn + router + emb + L*n_exp*per_expert)/B:.1f}B (paper: 47B)')
print(f'  activated per token (excluding input table): {(attn + router + emb / 2 + L*k*per_expert)/B:.1f}B (paper: 13B)')
