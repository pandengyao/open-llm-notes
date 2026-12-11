#!/usr/bin/env python3
"""Numbers for the M-RoPE page (numpy only).
1. Position indices, following the rules of Qwen2VLModel.get_rope_index / get_vision_position_ids in transformers 5.17:
   text uses the same index on all three axes; image patches keep t fixed, h = start + row, w = start + column; text after the image continues from start + max(rows, columns)
   (indices are on the grid after 2×2 merging). Compared with 1-D RoPE indices assigned in row-major order.
2. Which frequencies each axis gets:
   Qwen2-VL-7B: head_dim 128 (64 pairs), rope_theta 1e6, mrope_section [16, 24, 24], split into contiguous sections (first 16 pairs to t, next 24 to h, last 24 to w).
   Qwen3-VL / Qwen3.5 onward: 64-dim rope part (32 pairs, head_dim 256 × partial_rotary_factor 0.25), rope_theta 1e7,
   mrope_section [11, 11, 10], interleaved (pairs 1, 4, 7, ... to h, pairs 2, 5, 8, ... to w, the rest to t); see recomposition_frequencies in modeling_qwen3_5.py."""
import numpy as np


def ids_1d(n_text0, H, W, n_text1):
    return list(range(n_text0 + H * W + n_text1))


def ids_m(n_text0, H, W, n_text1):
    out = [(i, i, i) for i in range(n_text0)]
    s = n_text0
    out += [(s, s + r, s + c) for r in range(H) for c in range(W)]
    s += max(H, W)
    out += [(s + i,) * 3 for i in range(n_text1)]
    return out


H, W = 8, 8  # 224×224, patch 14 → 16×16, 2×2 merge → 8×8 (Qwen2-VL paper §2.1: 66 tokens including the two special tokens at start and end)
a, m = ids_1d(1, H, W, 1), ids_m(1, H, W, 1)
print("1. One 224×224 image (8×8 = 64 image tokens), with 1 text token before and after:")
print("   1-D RoPE: first text token after the image has index %d; M-RoPE: %s" % (a[-1], m[-1]))
r0, r1 = 1 + 0 * W + 3, 1 + 1 * W + 3  # row 0 column 3, and the patch directly below it
print("   two vertically adjacent patches: 1-D index difference %d; M-RoPE difference on the three axes %s" % (a[r1] - a[r0], tuple(int(x) for x in np.subtract(m[r1], m[r0]))))
r2 = 1 + 0 * W + 7; r3 = 1 + 1 * W + 0  # last column of row 0, and column 0 of row 1
print("   end of one row and start of the next (a full row width apart in the image): 1-D index difference %d; M-RoPE difference %s" % (a[r3] - a[r2], tuple(int(x) for x in np.subtract(m[r3], m[r2]))))


def axes(sec, interleaved):
    n = sum(sec)
    lab = np.empty(n, dtype="<U1")
    if not interleaved:
        lab[: sec[0]] = "t"; lab[sec[0]: sec[0] + sec[1]] = "h"; lab[sec[0] + sec[1]:] = "w"
    else:
        lab[:] = "t"
        lab[1: sec[1] * 3: 3] = "h"
        lab[2: sec[2] * 3: 3] = "w"
    return lab


print("2. Pairs per axis and wavelength range (wavelength = how many index steps one full rotation takes):")
for name, base, sec, inter in [("Qwen2-VL-7B, contiguous sections", 1e6, [16, 24, 24], False), ("Qwen3.8-27B, interleaved", 1e7, [11, 11, 10], True)]:
    n = sum(sec)
    lam = 2 * np.pi * base ** (np.arange(n) / n)
    lab = axes(sec, inter)
    print("   %s (%d pairs, rope_theta %g):" % (name, n, base))
    for ax in "thw":
        l = lam[lab == ax]
        print("     %s: %2d pairs, wavelength %.1f to %.0f" % (ax, len(l), l.min(), l.max()))
    print("     layout:", "".join(lab))
