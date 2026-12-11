# Illustrative model: N GPUs in total, a for prefill and N-a for decode, with per-GPU capacity taken from the measurements in DistServe Fig. 1.
# Source: Zhong et al. 2024, arXiv 2401.09670, §1 and Fig. 1: 13B model, input 512, output 64, A100 80GB, 90% SLO attainment.
#   single GPU, colocated (prefill and decode on the same GPU, vLLM): 1.6 rps
#   single GPU prefill only: 5.6 rps; single GPU decode only: 10 rps
# Assumptions (illustrative): each phase's SLO-meeting throughput scales linearly with GPU count (replicas); the two phases transfer KV over a fast enough link such as NVLink.
# KV size: Fig. 1 only says "13B parameters", so OPT-13B's shape is used here (vLLM paper §3): KV per token is 2 × 5120 × 40 × 2 bytes = 819,200 bytes.
# For comparison: the example in DistServe §3.3, where the KV of one 512-token OPT-66B request is about 1.13 GB, requiring 90 Gbps at 10 rps.
# Usage: python3 pd_model.py
N = 8
PRE, DEC, COLO = 5.6, 10.0, 1.6
KV_PER_TOKEN = 2 * 5120 * 40 * 2
KV_REQ = KV_PER_TOKEN * 512
print(f'KV per token {KV_PER_TOKEN} B; per 512-token request {KV_REQ / 1e9:.3f} GB')
print(f'colocated on {N} GPUs: {N * COLO:.1f} rps')
for a in range(1, N):
    d = N - a
    cap_p, cap_d = a * PRE, d * DEC
    g = min(cap_p, cap_d)
    gbps = g * KV_REQ * 8 / 1e9
    print(f'prefill {a} + decode {d}: prefill side {cap_p:5.1f}, decode side {cap_d:5.1f} -> {g:5.1f} rps ({g / N:.2f}/GPU, {g / (N * COLO):.2f}x colocated); KV transfer {gbps:.0f} Gbps')
