#!/usr/bin/env python3
# A few MLA numbers: per-token cache, the ratio versus MHA, and multiply-adds per generation step before and after matrix absorption.
# Dimensions from config.json of deepseek-ai/DeepSeek-V3: 61 layers, 128 heads, kv_lora_rank 512,
# qk_nope_head_dim 128, qk_rope_head_dim 64, v_head_dim 128.
# The absorption algorithm follows the official inference/model.py (the non-naive branch of MLA.forward):
#   q_nope (128 dims) is first multiplied by the K block of wkv_b (128×512) to get 512 dims, then scored against the cached c;
#   q_pe (64 dims) is scored against the cached 64-dim positional key; c is summed by the weights, then multiplied by the V block of wkv_b (512→128), and finally passed through wo.
# Only multiply-adds for "one layer, one generation step, dependent on context" are counted, plus the fixed extra cost of absorption; the q projection and wo are identical across approaches and not counted.
# The MHA comparison uses the kv.ts measurement basis: 128 heads, 128 dims each for K and V (DeepSeek-V2 paper Table 1, excluding the 64 RoPE dims).
L, H, DC, DN, DR, DV = 61, 128, 512, 128, 64, 128
GiB = 2 ** 30

mla_layer = DC + DR                 # 576
mha_layer = 2 * H * DN              # 32,768
print(f'per layer per token: MLA {mla_layer}, MHA {mha_layer:,}, ratio 1/{mha_layer/mla_layer:.1f}')
print(f'equivalent GQA groups: {mla_layer/(2*DN):.2f} (DeepSeek-V2 Table 1 says 2.25)')
for T in (4096, 32768, 131072, 163840):
    a, b = L * mla_layer * T * 2 / GiB, L * mha_layer * T * 2 / GiB
    print(f'T={T:>7,}  MLA {a:6.2f} GiB   MHA {b:7.1f} GiB')

# multiply-adds for one layer, one generation step
mha = lambda t: t * H * (DN + DN)                         # scoring t×128×128 + reading v t×128×128
naive = lambda t: t * DC * H * (DN + DV) + t * H * (DN + DR) + t * H * DV  # expand the t c vectors, then compute as MHA
absorb_fixed = H * DN * DC + H * DC * DV                  # q_nope→512, output 512→128
absorb = lambda t: absorb_fixed + t * H * (DC + DR) + t * H * DC
print(f'\nMACs per step (one layer): MHA t×{mha(1):,}; cache only c and expand every step t×{naive(1):,}; absorbed {absorb_fixed:,} + t×{absorb(1)-absorb_fixed:,}')
for t in (1, 2, 1024, 32768, 131072):
    print(f't={t:>7,}  MHA {mha(t):>16,}  expand {naive(t):>18,}  absorb {absorb(t):>16,}  expand/absorb {naive(t)/absorb(t):6.1f}  absorb/MHA {absorb(t)/mha(t):5.2f}')
# cache read from GPU memory per step (one layer, BF16)
for t in (131072,):
    print(f'\ncache read per layer per step: MHA {mha_layer*t*2/2**20:.0f} MiB, MLA {mla_layer*t*2/2**20:.0f} MiB; '
          f'MACs per byte of cache read: MHA {mha(t)/(mha_layer*t*2):.1f}, MLA absorbed {absorb(t)/(mla_layer*t*2):.0f}')

# Prefill: n queries computed together over t context tokens (causal mask roughly counted as half). Expand once and share across all queries, or compute every query in absorbed form?
for n in (10000,):
    t = n
    pairs = n * t / 2
    expand = t * DC * H * (DN + DV) + pairs * H * (DN + DR + DV)
    absorb_p = n * absorb_fixed + pairs * H * (DC + DR + DC)
    print(f'\nprefill of {n:,} tokens: expand first {expand/1e12:.1f} trillion MACs, absorb per query {absorb_p/1e12:.1f} trillion; expanding saves {absorb_p/expand:.1f}x')
