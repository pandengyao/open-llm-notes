"""Values for the RadixAttention page's interactive figure (illustrative scenario).

A real radix tree: each edge stores a run of tokens, and a chain without branches is merged into one node;
on insertion, if the sequence shares only part of an edge's prefix, that edge is split in two.
Tokens are represented as "segment name × length"; the lengths are illustrative. Generated answers are also inserted into the tree (SGLang paper §3:
after a request finishes, the cache of both the prompt and the generated output is kept). Finally, LRU evicts the least recently used leaf first.

Run: python3 -I scripts/radix-attention/radix_demo.py
"""

SEG = {'system': 1200, 'docA': 3000, 'docB': 2500, 'q1': 40, 'answer1': 300,
       'followup': 30, 'q2': 35, 'q3': 50, 'other-system': 900, 'q4': 20}


def toks(parts):
    out = []
    for p in parts:
        out += [(p, i) for i in range(SEG[p])]
    return out


class Node:
    def __init__(self, key, parent):
        self.key, self.parent, self.kids, self.last = key, parent, {}, 0


root = Node([], None)
clock = 0


def match_insert(seq):
    """Return the number of tokens hit, and insert the missed part into the tree."""
    global clock
    clock += 1
    node, i, hit = root, 0, 0
    while i < len(seq):
        child = node.kids.get(seq[i])
        if child is None:
            new = Node(seq[i:], node)
            new.last = clock
            node.kids[seq[i]] = new
            return hit
        k = 0
        while k < len(child.key) and i + k < len(seq) and child.key[k] == seq[i + k]:
            k += 1
        if k < len(child.key):           # shares only part of this edge: split it
            mid = Node(child.key[:k], node)
            node.kids[seq[i]] = mid
            child.key = child.key[k:]
            child.parent = mid
            mid.kids[child.key[0]] = child
            child = mid
        child.last = clock
        hit += k
        i += k
        node = child
    return hit


def segs(key):
    names = []
    for name, _ in key:
        if not names or names[-1] != name:
            names.append(name)
    return '+'.join(names)


def show(node=root, depth=0):
    for c in node.kids.values():
        print('  ' * depth + f'- {segs(c.key)} ({len(c.key)})')
        show(c, depth + 1)


reqs = [
    ['system', 'docA', 'q1'],
    ['system', 'docA', 'q2'],
    ['system', 'docB', 'q3'],
    ['system', 'docA', 'q1', 'answer1', 'followup'],
    ['other-system', 'q4'],
]
total = computed = 0
for n, r in enumerate(reqs, 1):
    seq = toks(r)
    # after request 1 finishes, its prompt and generated answer enter the tree together (one unbranched chain, a single node, as in step 2 of SGLang paper Fig. 3)
    h = match_insert(toks(r + ['answer1']) if n == 1 else seq)
    h = min(h, len(seq))
    total += len(seq)
    computed += len(seq) - h
    print(f'request {n}: {"+".join(r)}, {len(seq)} tokens, {h} hit, {len(seq) - h} to compute')
print(f'\nthe five prompts total {total} tokens; with prefix caching, {computed} are prefilled, '
      f'{computed / total * 100:.1f}%')
print('\nthe tree:')
show()

# LRU: find the least recently used leaf
leaves = []
def walk(n):
    for c in n.kids.values():
        (leaves.append(c) if not c.kids else walk(c))
walk(root)
old = min(leaves, key=lambda x: x.last)
print(f'\nwhen GPU memory runs out, evict the least recently used leaf first: {segs(old.key)} (last used at access {old.last})')
