"""Values for the HiCache page's interactive figure: for a prefix that has already been computed, which is faster, loading it back into GPU memory from another storage tier, or re-running prefill?

Compares only the time of two things (amortized per token):
  load back: this token's KV cache bytes ÷ link bandwidth
  recompute: this token's prefill floating-point operations ÷ achieved GPU throughput
Both are idealized estimates: no queueing, no startup latency, no overlap of transfer and compute, and no multi-GPU sharding.

Model configs from config.json on Hugging Face (read 2026-11-27):
  Qwen3-0.6B: 28 layers, 16 query heads, 8 KV heads, head_dim 128, about 0.44B non-embedding params (model card)
  Qwen3-32B : 64 layers, 64 query heads, 8 KV heads, head_dim 128, about 31.2B non-embedding params (model card)
  DeepSeek-V3: 61 layers, MLA, 512 + 64 = 576 values stored per token per layer; 37B activated params (technical report)
  Linear-layer cost per token is taken as 2 × params (or activated params); prefilling a prefix doesn't need the output head, so embedding and output head are excluded.
  DeepSeek-V3 doesn't fit on one GPU; only the per-token ratio of bytes to compute is compared here, amortized over a "hypothetical single H100".
  Attention cost: with prefix length L, token t scores against and reads values from the t tokens before it,
    QKᵀ and PV each cost 2·heads·head_dim·t operations, with average t = L/2.
    DeepSeek-V3's MLA is counted as 128 heads, 192 dims for q·k, 128 dims for v (qk_nope + qk_rope and v_head_dim in the config).
Hardware (illustrative):
  H100 SXM peak BF16 dense matmul 989 TFLOPs/s (the figure cited in FA3 paper §3.1), assuming prefill reaches 50% of peak.
  Link bandwidths are nominal: PCIe 5.0 x16 about 64 GB/s one way; one NVMe SSD about 7 GB/s; one 400 Gb/s NIC 50 GB/s.

Run: python3 -I scripts/hicache/break_even.py
"""

PEAK, MFU = 989e12, 0.5
models = {
    'Qwen3-0.6B': dict(layers=28, kv_per_layer=2 * 8 * 128, params=0.44e9, heads=16, dqk=128, dv=128),
    'Qwen3-32B': dict(layers=64, kv_per_layer=2 * 8 * 128, params=31.2e9, heads=64, dqk=128, dv=128),
    'DeepSeek-V3': dict(layers=61, kv_per_layer=576, params=37e9, heads=128, dqk=192, dv=128),
}
links = {'CPU memory (PCIe 5.0 x16)': 64e9, 'remote storage (400 Gb/s NIC)': 50e9, 'local NVMe SSD': 7e9}
L = 8192

for name, m in models.items():
    kv_bytes = m['layers'] * m['kv_per_layer'] * 2          # BF16
    lin = 2 * m['params']
    attn = 2 * m['layers'] * m['heads'] * (m['dqk'] + m['dv']) * (L / 2)
    flops = lin + attn
    t_re = flops / (PEAK * MFU)
    be = kv_bytes / t_re
    print(f'== {name}: KV per token {kv_bytes / 1024:.1f} KiB, prefill {flops / 1e9:.2f} GFLOP'
          f' (linear {lin / 1e9:.2f} + attention {attn / 1e9:.2f}, prefix {L})')
    print(f'   recompute {t_re * 1e6:.2f} µs per token; for loading to beat recompute, bandwidth must be at least {be / 1e9:.1f} GB/s')
    for lk, bw in links.items():
        t_ld = kv_bytes / bw
        print(f'   {lk:<29} {t_ld * 1e6:6.2f} µs per token, {t_ld / t_re:5.2f}x recompute')
