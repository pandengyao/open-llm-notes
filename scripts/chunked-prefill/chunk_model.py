# Illustrative model: one long prefill + D requests in decode; how chunk size c affects "the longest single wait for other requests" and "time to first token for the long prompt".
# Model (illustrative, not measured): step time = t0 * max(1, n / N_STAR), where n is the number of tokens packed into the step (D decode tokens + one prefill chunk).
#   t0      = time of a pure decode step (bound by weight-read bandwidth; with few tokens it barely changes with token count)
#   N_STAR  = token count at which compute saturates; Sarathi-Serve Figs. 4 and 6: prefill saturates an A100 at about 512 tokens; LLaMA2-70B linear layers only become compute-bound at about 500-600 tokens (§3.1 footnote)
# The extra overhead of chunking is not included (later chunks must re-read earlier chunks' KV; Sarathi §5.4.1: on Yi-34B, prefill is at most about 25% slower with chunk size 512, and almost no slower at 2048).
# Usage: python3 chunk_model.py
D, P, N_STAR = 16, 8192, 512
for c in (128, 256, 512, 1024, 2048, 4096, 8192):
    steps = -(-P // c)
    step_t = max(1.0, (D + c) / N_STAR)
    ttft = steps * step_t
    print(f'c={c:5d}: {steps:3d} steps, {step_t:5.2f} t0 per step (longest wait for others), prefill total {ttft:6.2f} t0, each decode request emits {steps} tokens meanwhile')
