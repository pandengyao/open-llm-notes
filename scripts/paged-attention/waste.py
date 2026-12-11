"""Values for the PagedAttention page's interactive figure (illustrative scenario).

The KV cache space on one GPU is taken as 8192 token slots; 16 requests queue in arrival order,
and each request's final total length (prompt + output) is hard-coded below (illustrative data, not measured).
Two allocation schemes:
  reserve: each request, on arrival, reserves one contiguous block for the max length 2048 (the older approach described in vLLM paper §3.1)
  paged  : allocate in blocks of B tokens; the last block may be partly empty (vLLM paper §4.2)
Both are first-come-first-served: if the request at the front doesn't fit, later ones are not admitted either (no skipping ahead).

Run: python3 -I scripts/paged-attention/waste.py
"""
import math

CAP = 8192
MAXLEN = 2048
LENS = [412, 1180, 95, 640, 268, 1530, 77, 903, 350, 1210, 188, 560, 720, 140, 455, 990]


def admit(cost):
    used = 0
    n = 0
    for L in LENS:
        c = cost(L)
        if used + c > CAP:
            break
        used += c
        n += 1
    return n, used


def report(name, cost):
    n, alloc = admit(cost)
    tokens = sum(LENS[:n])
    print(f"{name:<26} admitted {n:>2}, allocated {alloc:>5} slots, {tokens:>5} actually hold tokens, "
          f"{tokens / alloc * 100:5.1f}% of allocated, {tokens / CAP * 100:5.1f}% of total space")


report("reserve max length 2048", lambda L: MAXLEN)
for B in (16, 64, 256):
    report(f"paged, block size {B}", lambda L, B=B: math.ceil(L / B) * B)

print("\nFor comparison: in vLLM paper Fig. 2 (the experiment in §6.2), the fraction of memory actually holding tokens is 20.4%-38.2% for prior systems and 96.3% for vLLM.")
