# Numbers for the MQA page's interactive figure (MqaBatch.svelte): when generating b sequences at once, how much is read from GPU memory per step, how much that amortizes to per token, and the max tokens per second one GPU can produce.
# Model shape: Llama-2-7B (config.json of the NousResearch/Llama-2-7b-hf mirror: 32 layers, hidden 4096, 32 heads × 128 dims, num_key_value_heads 32,
#   max_position_embeddings 4096; total_size 13,476,839,424 bytes in model.safetensors.index.json, FP16).
# MQA variant: same shape, with only 1 K/V group. Weights are treated as unchanged: in Shazeer 2019's comparison the saved parameters were added to the FFN to keep the total the same (§4.1).
# Hardware: H100 SXM, memory bandwidth 3.35 TB/s, BF16 dense 989 TFLOPS, 80 GB memory (NVIDIA published figures).
# Each step: read the weights once + read every sequence's KV cache once; compute = b × (2 × params + attention 4·n·L·h·d_h).
# Time is estimated as max(bytes read / bandwidth, compute / throughput) (roofline), excluding activations, communication, and kernel overhead; this is an upper-bound estimate, not a measurement.
# Usage: python3 scripts/mqa/mqa_batch.py
L, H, D, HID, N = 32, 32, 128, 4096, 4096
W = 13_476_839_424
P = W / 2
BW, PEAK, MEM = 3.35e12, 989e12, 80e9

def kv(groups, n=N):
    return 2 * L * groups * D * n * 2          # K and V, 2 bytes each

def step(b, groups):
    by = W + b * kv(groups)
    fl = b * (2 * P + 4 * N * L * H * D)
    t = max(by / BW, fl / PEAK)
    return by, fl, t

print(f'KV cache per sequence ({N} tokens): MHA {kv(H)/2**30:.3f} GiB, MQA {kv(1)/2**20:.1f} MiB')
for g, name in ((H, 'MHA'), (1, 'MQA')):
    cap = int((MEM - W) // kv(g))
    print(f'{name}: {cap} sequences fit in 80 GB (weights {W/1e9:.2f} GB)')
print('b     | MHA: GB read/step / GB per token / tok/s / compute util | MQA: GB read/step / GB per token / tok/s / compute util')
for b in (1, 2, 4, 8, 16, 32, 64, 128, 256, 512):
    row = f'{b:<5} |'
    for g in (H, 1):
        by, fl, t = step(b, g)
        row += f' {by/1e9:8.1f} {by/b/1e9:7.3f} {b/t:9.0f} {fl/PEAK/t:5.0%} |'
    print(row)
# amortization floor: for large b, the read per token approaches one sequence's KV cache
print(f'floor: MHA {kv(H)/1e9:.2f} GB per token, MQA {kv(1)/1e9:.3f} GB; ratio {H}')
print(f'upper bound on compute/read ratio (b→∞): MHA {(2*P+4*N*L*H*D)/kv(H):.1f}, MQA {(2*P+4*N*L*H*D)/kv(1):.0f} FLOP/byte; H100 ridge point about {PEAK/BW:.0f}')

# A different scenario: context shrinks from 4096 to 256, same B sequences; how much faster MQA is than MHA (used in the page's "try a different scenario" section).
# B = 16: at 4096 context MHA still fits in 80 GB (limit 30 sequences), so both are configurations that can actually run.
B = 16
for n in (4096, 256):
    def kvn(g): return 2 * L * g * D * n * 2
    r = []
    for g in (H, 1):
        by = W + B * kvn(g); fl = B * (2 * P + 4 * n * L * H * D)
        r.append(B / max(by / BW, fl / PEAK))
    print(f'context {n}, {B} sequences: MHA cache {B*kvn(H)/1e9:.1f} GB, MHA {r[0]:.0f} token/s, MQA {r[1]:.0f} token/s, MQA is {r[1]/r[0]:.2f}x MHA')
# MQA with 512 sequences: how long reading and computing each take (to see which is the bottleneck)
by, fl, t = step(512, 1)
print(f'MQA 512 sequences: read {by/BW*1e3:.2f} ms, compute {fl/PEAK*1e3:.2f} ms, bottleneck is {"memory reads" if by/BW >= fl/PEAK else "compute"}')
