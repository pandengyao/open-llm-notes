# Static vs. continuous batching: the same sequence of requests and the same B slots; count total steps and idle cells.
# Assumptions (illustrative): all requests are queued at time 0; each request generates 1 token per step; step time does not depend on how many requests are in the batch (roughly true when decode is memory-bandwidth bound);
# prefill is not counted as separate steps (the next page, "chunked prefill", covers how it is slotted in).
# Usage: python3 schedule_sim.py
def static(lens, B):
    t, rows, fin = 0, [[] for _ in range(B)], {}
    for i in range(0, len(lens), B):
        batch = list(enumerate(lens))[i:i + B]
        span = max(L for _, L in batch)
        for s in range(B):
            if s < len(batch):
                r, L = batch[s]; rows[s] += [r] * L + [None] * (span - L); fin[r] = t + L
            else:
                rows[s] += [None] * span
        t += span
    return t, rows, fin

def continuous(lens, B):
    t, rows, fin = 0, [[] for _ in range(B)], {}
    queue = list(enumerate(lens)); left = [0] * B; who = [None] * B
    while queue or any(l > 0 for l in left):
        for s in range(B):
            if left[s] == 0 and queue:
                who[s], left[s] = queue.pop(0)
        for s in range(B):
            if left[s] > 0:
                rows[s].append(who[s]); left[s] -= 1
                if left[s] == 0: fin[who[s]] = t + 1
            else:
                rows[s].append(None)
        t += 1
    return t, rows, fin

SETS = {'mixed lengths': [9, 2, 5, 3, 2, 7, 3, 4], 'equal lengths': [4] * 8, 'one very long': [12, 2, 2, 2, 2, 2, 2, 2],
        # Counterexample (cited in the text, not in the interactive figure): same total work of 35, more skewed lengths, and continuous batching saves only 1 step
        'more skewed, same total': [28, 1, 1, 1, 1, 1, 1, 1]}
B = 4
for name, lens in SETS.items():
    print(name, lens)
    for label, f in (('static', static), ('continuous', continuous)):
        T, rows, fin = f(lens, B)
        used = sum(lens)
        print(f'  {label}: total steps {T}, idle cells {B * T - used}/{B * T} = {100 * (B * T - used) / (B * T):.0f}%, mean completion step {sum(fin.values()) / len(fin):.2f}')
