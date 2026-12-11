# Numbers used on the N-gram lookup (Engram) page. Standard library only.
#
# 1. How large DeepSeek-V4.1-Flash's tables are and how many rows each token reads: recomputed following config.json and inference/engram.py.
#    config fields: engram_layer_ids [1, 14], engram_max_ngram_size 4 (looks up lengths 2, 3 and 4), engram_n_heads 8,
#    engram_head_dim 256, engram_vocab_size 16000000, engram_num_embeddings [384006168, 384016682],
#    vocab_size 129280, engram_compressed_vocab_size 99092, hidden_size 5120, moe_intermediate_size 2304.
#    EngramLayout in engram.py: each layer, length and head gets its own block of rows, whose size is the next unused prime above 16,000,000.
# 2. A mathematical upper bound: in engram.py, the 8 heads for one length first compute the same integer rolling (each token id multiplied by an odd number, then XORed),
#    then each takes it modulo a different prime. When two n-grams have different rolling values, landing in the same row on some set of heads
#    is equivalent to the product of those primes dividing the difference of the two rolling values; the difference is less than 2^63 in absolute value, while the product of three primes above 16 million already exceeds 2^63,
#    so they can collide in the same row on at most 2 heads. The bound does not cover the case where the rolling values themselves are equal (different n-grams XOR to the same number).
# 3. Illustrative numbers for the interactive figure src/components/widgets/EngramHash.svelte: the same hashing scheme with small ids and small primes, counting pairs that "collide on every head".
# Usage: python3 -I engram_numbers.py

from itertools import combinations


def is_prime(n):
    if n < 2:
        return False
    if n % 2 == 0:
        return n == 2
    i = 3
    while i * i <= n:
        if n % i == 0:
            return False
        i += 2
    return True


def next_prime(start, seen):
    c = start + 1
    while not is_prime(c) or c in seen:
        c += 1
    return c


# ── 1. V4.1-Flash ───────────────────────────────
layers, max_n, heads, head_dim, start = [1, 14], 4, 8, 256, 16_000_000
num_embeddings = [384_006_168, 384_016_682]
seen, rows_per_layer, all_primes = set(), [], []
for _ in layers:
    total = 0
    for _ in range(max_n - 1):
        cur = start - 1
        for _ in range(heads):
            cur = next_prime(cur, seen)
            seen.add(cur)
            total += cur
            all_primes.append(cur)
    rows_per_layer.append(total)
print('rows per layer (recomputed per engram.py):', rows_per_layer, '; config:', num_embeddings, '; match' if rows_per_layer == num_embeddings else '; MISMATCH!')
params = sum(num_embeddings) * head_dim
print(f'table params: {sum(num_embeddings):,} rows × {head_dim} = {params/1e9:.1f}B')
reads = len(layers) * (max_n - 1) * heads
print(f'each token reads {len(layers)} layers × {max_n - 1} lengths × {heads} heads = {reads} rows, {reads * head_dim:,} values in total')
expert = 3 * 5120 * 2304
print(f'for comparison: one routed expert (SwiGLU, 5120 → 2304 → 5120) has {expert/1e6:.1f}M params; 196.6B is enough for {params/expert:,.0f} such experts')
print(f'the table params each token reads are only {reads*head_dim/params:.1e} of the full table; a selected expert uses all {expert/1e6:.1f}M of its params')
print(f'vocab compression: 129,280 → 99,092, {(1 - 99092/129280)*100:.1f}% smaller (paper §2.2 reports 23% for a 128K vocab)')
p_min = min(all_primes)
print(f'smallest prime {p_min:,}; product of two {p_min**2:.2e}, product of three {p_min**3:.2e}; 2^63 = {2**63:.2e}')
print('  → two same-order n-grams with different rolling values collide in the same row on at most 2 of the 8 heads')
print()

# ── 2. Illustration for the interactive figure ──────
# a sentence split into 16 tokens as in paper Fig. 7; ids are illustrative (order of first appearance plus 101), multipliers are small odd numbers, primes are 11, 13, 17, 19
tokens = ['中国', '四大', '发明', '包括', '：', '造纸', '术', '、', '指南', '针', '、', '火药', '和', '印刷', '术', '。']
ids, vocab = [], {}
for tk in tokens:
    vocab.setdefault(tk, 101 + len(vocab))
    ids.append(vocab[tk])
# Two odd multipliers (illustrative). They were hand-picked so that the default selection "四大 发明" still fully collides with one n-gram at 2 heads, which makes it easy to see;
# with this pair, the number of fully colliding pairs at 1, 2 and 3 heads (9, 1, 0) is close to the expectation for a random hash (9.55, 0.73, 0.04).
M0, M1 = 40001, 9973
PRIMES = [11, 13, 17, 19]
grams = {}
for t in range(1, len(ids)):
    key = (tokens[t - 1], tokens[t])
    grams.setdefault(key, (ids[t] * M0) ^ (ids[t - 1] * M1))
print(f'distinct 2-grams in this sentence: {len(grams)}')
for k in range(1, 5):
    pr = PRIMES[:k]
    slots = {g: tuple(v % p for p in pr) for g, v in grams.items()}
    pairs = [(a, b) for a, b in combinations(slots, 2) if slots[a] == slots[b]]
    expect = len(list(combinations(slots, 2)))
    for p in pr:
        expect /= p
    print(f'  {k} heads (primes {pr}): {len(pairs)} n-gram pairs collide on every head (random-hash expectation about {expect:.2f})',
          ' '.join(''.join(a) + '=' + ''.join(b) for a, b in pairs))
sel = ('四大', '发明')
print('  row index of "四大发明" on each head:', [grams[sel] % p for p in PRIMES])
print()

# ── 3. Without hashing, one row per possible n-gram: how large the table would be ──
V = 99_092   # compressed vocab (engram_compressed_vocab_size in the config)
for n in (2, 3, 4):
    print(f'possible {n}-grams: {V}^{n} = {V**n:.2e}; at 256 dims per row that is {V**n*256:.2e} params')
