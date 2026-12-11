# A few numbers for expert parallelism: how many other GPUs each token must visit; how much expert weight each GPU holds; how unevenly tokens land on GPUs within one step.
# Uses DeepSeek-V3's config.json: hidden_size 7168, moe_intermediate_size 2048, n_routed_experts 256, num_experts_per_tok 8,
#   first_k_dense_replace 3 (the first 3 layers are dense FFN), num_hidden_layers 61, hence 58 MoE layers; weights are FP8 (quantization_config.fmt = e4m3).
# Assumptions (illustrative): the router picks 8 of the 256 experts uniformly at random (real routing is not uniform; V3 also has group-limited routing with n_group 8 / topk_group 4, not modeled here);
#   experts are split contiguously by index across G GPUs; the GPU a token starts on (its "home") is a random one of the G;
#   a token sent to several experts on the same GPU is sent only once (deduplicated per GPU);
#   dispatch uses FP8 (1 byte per value, scaling factors not counted; as in V3 training, tech report §3.3.3, and DeepEP supports FP8 dispatch), combine uses BF16 (2 bytes);
#   shared and redundant experts are not counted (in V3 decoding the shared expert is treated as a mandatory routed expert on its own GPU, so each token visits 1 more GPU beyond its 8 routed experts, §3.4.2).
# Usage: python3 ep_traffic.py
import random
from math import comb

E, K, H, FF, MOE_LAYERS = 256, 8, 7168, 2048, 58
EXPERT_PARAMS = 3 * H * FF                       # the three matrices: gate, up, down
SEND, BACK = H * 1, H * 2                        # bytes: FP8 dispatch, BF16 combine
print(f'{EXPERT_PARAMS / 1e6:.2f}M params per expert; 58 layers × 256 experts = {MOE_LAYERS * E * EXPERT_PARAMS / 1e9:.1f}B (V3 total params 671B)')
print(f'round trip per target GPU {SEND} + {BACK} = {SEND + BACK} bytes = {(SEND + BACK) / 1024:.0f} KiB')
print()
print(f'{"G":>4} {"exp/GPU":>8} {"remote GPUs":>11} {"KiB/layer":>10} {"expert GB/GPU (FP8)":>20}')
for G in (1, 2, 4, 8, 16, 32, 64, 128, 256):
    m = E // G
    p = 1 - comb(E - m, K) / comb(E, K)          # probability that a given GPU holds at least one selected expert
    remote = (G - 1) * p                          # expected number of other GPUs visited (home GPU excluded)
    traffic = remote * (SEND + BACK) / 1024
    w_gb = m * MOE_LAYERS * EXPERT_PARAMS / 1e9   # FP8: one byte per parameter
    print(f'{G:>4} {m:>8} {remote:>11.2f} {traffic:>10.1f} {w_gb:>20.1f}')

print()
# Tokens received per GPU in one step: 256 GPUs with 1 expert each (V3's decode placement), uniform random routing.
# This only shows that "balanced on average does not mean balanced at every step"; when expert compute is memory-bandwidth bound (V3 decode, §3.4.2), time is not proportional to token count.
print('uniform random routing, 256 GPUs with 1 expert each, tokens received per GPU in one step: busiest / mean (averaged over 200 trials)')
random.seed(0)
for N in (64, 256, 1024, 4096, 16384):
    ratios = []
    for _ in range(200):
        load = [0] * E
        for _ in range(N):
            for e in random.sample(range(E), K): load[e] += 1
        ratios.append(max(load) / (N * K / E))
    print(f'  {N:>6} tokens per step (all GPUs combined): mean {N * K / E:6.1f} per GPU, busiest/mean = {sum(ratios) / len(ratios):.2f}')

