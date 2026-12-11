#!/usr/bin/env python3
# SWA: with L layers and a window of W tokens per layer (including itself), the maximum number of input tokens one token in the last layer can see.
# Recurrence: in layer 1, position i sees i−W+1 … i; in layer k it sees the union of the visible ranges of those positions in the previous layer,
# and each position reaches one more window back, so the union is i − k(W−1) … i, k(W−1)+1 tokens in total.
# The Mistral 7B paper (arXiv 2310.06825, §2 Sliding Window Attention) says "at most W × k after k layers",
# an approximation of the same quantity for large W (the two differ by 0.02% at W=4096, k=32).
# Parameters come from each model's config.json; where the repo doesn't provide them (Mistral 7B), from paper Table 1.

def reach(L, W):
    return L * (W - 1) + 1

print('== visible range with window W per layer and L layers (including itself) ==')
for name, L, W in [('Mistral 7B (paper Table 1)', 32, 4096), ('gpt-oss-120b window layers', 18, 128),
                   ('Gemma 4 31B window layers', 50, 1024), ('MiMo-V2.6-Pro window layers', 60, 128),
                   ('Step-5-Preview window layers', 69, 512)]:
    r = reach(L, W)
    print(f'{name}: L={L}, W={W} → {r:,} tokens (paper L×W = {L*W:,}, differs by {abs(r-L*W)/max(r,L*W)*100:.2f}%)')

print()
print('== cache: stops growing once the window is full ==')
# Mistral 7B: 32 layers, 8 KV groups (GQA), 128 dims per head, BF16
L, KV, DH = 32, 8, 128
per_tok = L * KV * DH * 2          # values stored per token across all layers
GiB = 2 ** 30
for W in (4096,):
    for T in (32768, 131072):
        full = per_tok * T * 2
        swa = per_tok * min(T, W) * 2
        print(f'Mistral 7B, W={W}, T={T:,}: full context {full/GiB:.2f} GiB, SWA {swa/GiB:.2f} GiB, {full/swa:.0f}x smaller')
print('(the paper states: 8x cache reduction at 32k context)')

print()
print('== comparison: at the same 128K context, how many KV bytes each approach reads per token ==')
# gpt-oss-120b: 36 layers, 18 window (W=128) + 18 global, 8 KV groups, 64 dims per head
Lw, Lg, KV, DH = 18, 18, 8, 64
num = (Lw * KV * DH * 2 * min(128, 131072) + Lg * KV * DH * 2 * 131072)
print(f'gpt-oss-120b: 18 window layers + 18 global layers = {num*2/GiB:.2f} GiB (window part {Lw*KV*DH*2*128*2/GiB*1024:.1f} MiB)')
allfull = 36 * KV * DH * 2 * 131072 * 2
print(f'  if all 36 layers saw the full context: {allfull/GiB:.2f} GiB, {allfull/(num*2):.1f}x the mixed layout')  # num is an element count; multiply by 2 bytes to match allfull's units
print(f'  gpt-oss window layers chained: 18 layers × 127 + 1 = {reach(18, 128):,} tokens, under {reach(18,128)/131072*100:.1f}% of 128K')
print(f'  Gemma 4: 50 window layers (W=1024) chained reach {reach(50, 1024):,} tokens, short of 128K, about {reach(50,1024)/131072*100:.0f}% of it')
