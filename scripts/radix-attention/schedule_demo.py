"""Values for the "queue order" interactive figure on the RadixAttention page (illustrative scenario).

8 requests are in the queue at once: 4 ask about document A, 4 about document B, arriving alternately (A1 B1 A2 B2 ...).
Each request = the document (3000 tokens) + its own question (50 tokens).
The GPU memory reserved for the cache is taken as 4000 tokens (illustrative), enough for only one document.
Caching follows SGLang paper §3: radix tree + LRU, evicting the least recently used leaf first; one request runs at a time (for clarity).
Two orderings:
  fcfs   : first come, first served
  prefix : each time, pick the request in the queue with the longest prefix hit (SGLang's longest-shared-prefix-first, paper Theorem 3.1)

Run: python3 -I scripts/radix-attention/schedule_demo.py
"""

DOC, Q, CAP = 3000, 50, 4000
queue = [('A', 1), ('B', 1), ('A', 2), ('B', 2), ('A', 3), ('B', 3), ('A', 4), ('B', 4)]


def run(order):
    # nodes in the cache: doc nodes 'A' / 'B', with question nodes ('A', i) hanging under their doc
    cache = {}            # node -> time of most recent use
    used = 0
    t = 0
    waiting = list(queue)
    out = []
    while waiting:
        t += 1
        if order == 'prefix':
            waiting.sort(key=lambda r: -(DOC if r[0] in cache else 0))   # stable sort: arrival order is kept among equal hits
        doc, i = waiting.pop(0)
        hit = DOC if doc in cache else 0
        need = (DOC - hit) + Q
        cache[doc] = t
        # make room: evict the least recently used leaf first (a question node, or a document node with no children); the doc in use can't be evicted
        while used + need > CAP:
            leaves = [n for n in cache if n != doc and (isinstance(n, tuple) or not any(isinstance(m, tuple) and m[0] == n for m in cache))]
            victim = min(leaves, key=lambda n: cache[n])
            used -= Q if isinstance(victim, tuple) else DOC
            del cache[victim]
        used += need
        cache[(doc, i)] = t
        out.append((f'{doc}{i}', hit, need))
    return out


for order in ('fcfs', 'prefix'):
    rows = run(order)
    total = len(rows) * (DOC + Q)
    pre = sum(r[2] for r in rows)
    hit = sum(r[1] for r in rows)
    print(f'== {order} ==')
    print('  execution order: ' + ' '.join(r[0] for r in rows))
    print('  hits per request: ' + ' '.join(str(r[1]) for r in rows))
    print(f'  prefilled {pre} tokens ({total} without reuse), hit rate {hit / total * 100:.1f}%')
