#!/usr/bin/env python3
"""Numbers for the YaRN page: rotation speed of each dimension pair of DeepSeek-V3's RoPE part (qk_rope_head_dim 64, rope_theta 10,000, training length 4096)
under four approaches, and how many tokens the length-extension training used.

Formulas (YaRN, Peng et al. 2023, arXiv:2309.00071, §3.1-3.3, Appendix A.2):
  θ_i = b^(−2i/d), r_i = L·θ_i / 2π (number of rotations within the training length)
  PI: h_i = θ_i / s
  NTK-aware: b' = b · s^(d/(d−2)), h_i = b'^(−2i/d)
  YaRN (NTK-by-parts), paper §3.2 Eq. 11: γ = clip((r − α)/(β − α), 0, 1), h_i = (1 − γ)·θ_i/s + γ·θ_i; α = 1, β = 32
  YaRN, DeepSeek-V3 reference implementation (modeling_deepseek.py; the interactive figure uses this version): dimension indices are solved back from rotation counts
    j(rot) = d·ln(L/(2π·rot)) / (2 ln b), low = floor(j(β)), high = ceil(j(α)),
    ramp_i = clip((i − low)/(high − low), 0, 1), h_i = ramp_i·θ_i/s + (1 − ramp_i)·θ_i
  Attention temperature: √(1/t) = 0.1·ln s + 1, logits multiplied by 1/t
"Unseen angles": r_i < 1 (less than one full rotation during training) and the angle s·L·h_i reached at the target length s·L exceeds the maximum training angle L·θ_i."""
import numpy as np

b, d, L = 1e4, 64, 4096
i = np.arange(d // 2)
th = b ** (-2 * i / d)
r = L * th / (2 * np.pi)
print("DeepSeek-V3 RoPE part: 32 dimension pairs; within training length 4096, %d pairs complete at least one rotation and %d do not" % ((r >= 1).sum(), (r < 1).sum()))
print("  %d pairs rotate more than 32 times (left unchanged by YaRN); %d pairs rotate between 1 and 32 times (smooth transition)" % ((r > 32).sum(), ((r >= 1) & (r <= 32)).sum()))

import math
jdim = lambda rot: d * math.log(L / (rot * 2 * math.pi)) / (2 * math.log(b))
low, high = max(math.floor(jdim(32)), 0), min(math.ceil(jdim(1)), d - 1)
ramp = np.clip((i - low) / (high - low), 0, 1)
print("transition band in the DeepSeek implementation: dimension indices %d to %d (pairs up to %d keep their original speed, pairs from %d on are slowed by a factor of s)" % (low, high, low, high))


def h(method, s):
    if method == "none": return th
    if method == "pi": return th / s
    if method == "ntk": return (b * s ** (d / (d - 2))) ** (-2 * i / d)
    if method == "yarn_paper":
        g = np.clip((r - 1) / (32 - 1), 0, 1)
        return (1 - g) * th / s + g * th
    return ramp * th / s + (1 - ramp) * th  # yarn: DeepSeek-V3 implementation

for s in [32, 40]:
    print("s = %d (4096 → %d)" % (s, s * L))
    print("  speed of pair 16 relative to original: DeepSeek implementation %.4f, paper formula %.4f" % (h("yarn", s)[16] / th[16], h("yarn_paper", s)[16] / th[16]))
    for m in ["none", "pi", "ntk", "yarn", "yarn_paper"]:
        hh = h(m, s)
        ood = ((r < 1) & (s * L * hh > L * th * (1 + 1e-9))).sum()
        over = (s * hh / th)[r < 1].max()  # for pairs with less than one rotation: max ratio of the angle reached at the target length to the max training angle
        print("  %-10s unseen angles in %2d pairs (up to %.2fx the max training angle); angle between adjacent tokens in the fastest pair %.3f rad (originally 1.000)" % (m, ood, over, hh[0]))
    print("  YaRN temperature: √(1/t) = %.3f, logits multiplied by %.3f" % (0.1 * np.log(s) + 1, (0.1 * np.log(s) + 1) ** 2))

# DeepSeek-V3 technical report §4.3: two stages of 1000 steps each; 32K sequences with batch 1920; 128K sequences with batch 480
t1 = 1000 * 1920 * 32 * 1024
t2 = 1000 * 480 * 128 * 1024
print("length-extension training: stage 1 %.1fB tokens, stage 2 %.1fB tokens, total %.1fB, %.2f%% of 14.8T" % (t1 / 1e9, t2 / 1e9, (t1 + t2) / 1e9, (t1 + t2) / 14.8e12 * 100))
