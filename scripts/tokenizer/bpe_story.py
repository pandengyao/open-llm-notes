# Generates the data for the nine figures on the tokenizer page (src/content/topics/zh/tokenizer.mdx).
# Usage: python3 scripts/tokenizer/bpe_story.py <tokenizer.json in the Qwen/Qwen3-0.6B directory, revision c1899de>
#   The same directory must also contain config.json and model.safetensors (Figure 8 reads rows of the embedding matrix).
#   Use Qwen3-0.6B, not Qwen3-0.6B-Base: the article cites c1899de. The two repos share merges.txt and vocab.json,
#   but Base's tokenizer.json has 22 added tokens (last ID 151,664) against 26 here (last ID 151,668), and the weights differ.
# Output goes to src/data/tokenizer-figures.json. The script checks each case: step-by-step merging matches the tokenizer's actual output,
# "use only the first N rules" matches the intermediate merge state at every breakpoint, and merged token id = 256 + rule index (0-based).
import json, pathlib, sys
from collections import Counter
from tokenizers import Tokenizer

path = sys.argv[1]
tok = Tokenizer.from_file(path)
model = json.load(open(path, encoding='utf-8'))['model']
merges = model['merges']
vocab = model['vocab']
rank = {tuple(m.split(' ') if isinstance(m, str) else m): r for r, m in enumerate(merges)}

# GPT-2's byte <-> printable-character mapping
bs = list(range(ord('!'), ord('~') + 1)) + list(range(ord('¡'), ord('¬') + 1)) + list(range(ord('®'), ord('ÿ') + 1))
cs = bs[:]; n = 0
for b in range(256):
    if b not in bs: bs.append(b); cs.append(256 + n); n += 1
b2u = {b: chr(c) for b, c in zip(bs, cs)}
u2b = {chr(c): b for b, c in zip(bs, cs)}

def raw(t): return bytes(u2b[ch] for ch in t)

def show(t):
    b = raw(t)
    try:
        s = b.decode('utf-8')
        return {'t': s.replace(' ', '␣'), 'hex': b.hex(' ').upper(), 'full': True}
    except UnicodeDecodeError:
        return {'t': b.hex(' ').upper(), 'hex': b.hex(' ').upper(), 'full': False}

def encode_steps(text):
    parts = [b2u[b] for b in text.encode('utf-8')]
    steps = []
    while True:
        cands = [rank.get((parts[j], parts[j + 1])) for j in range(len(parts) - 1)]
        live = [(r, j) for j, r in enumerate(cands) if r is not None]
        step = {'tokens': [show(p) for p in parts], 'cands': [None if r is None else r + 1 for r in cands]}
        if not live:
            step['pick'] = None
            steps.append(step)
            break
        r, j = min(live)
        step['pick'] = j
        step['rank'] = r + 1
        steps.append(step)
        parts[j:j + 2] = [parts[j] + parts[j + 1]]
    ids = [vocab[p] for p in parts]
    enc = tok.encode(text, add_special_tokens=False)
    assert ids == enc.ids, (text, ids, enc.ids)
    return steps, ids

out = {'merges': len(merges), 'vocab': len(vocab)}

# 1. Bytes: UTF-8 length of different characters
out['bytes'] = [{'ch': ch, 'bytes': list(ch.encode('utf-8'))} for ch in 'Aé苹🦙']

# 2. Training on a toy corpus
corpus = [('low', 5), ('lower', 2), ('newest', 6), ('widest', 3)]
words = [[list(w), c] for w, c in corpus]
rounds = []
for _ in range(8):
    pairs = Counter()
    for w, c in words:
        for a, b in zip(w, w[1:]): pairs[(a, b)] += c
    top = sorted(pairs.items(), key=lambda kv: (-kv[1], kv[0]))
    best, cnt = top[0]
    ties = [list(p) for p, k in top if k == cnt]
    # positions of this pair within each word
    hits = []
    for w, c in words:
        idx, i = [], 0
        while i < len(w) - 1:
            if (w[i], w[i + 1]) == best: idx.append(i); i += 2
            else: i += 1
        hits.append(idx)
    rounds.append({'before': [[list(w), c] for w, c in words], 'pairs': [[a, b, k] for (a, b), k in top],
                   'pick': list(best), 'count': cnt, 'ties': ties, 'hits': hits})
    new = []
    for w, c in words:
        o, i = [], 0
        while i < len(w):
            if i + 1 < len(w) and (w[i], w[i + 1]) == best: o.append(w[i] + w[i + 1]); i += 2
            else: o.append(w[i]); i += 1
        new.append([o, c])
    words = new
out['train'] = {'corpus': corpus, 'rounds': rounds, 'after': words,
                'base': sorted({ch for w, _ in corpus for ch in w})}

# 3. Step-by-step merging under the real rules
ex = []
for label, text in [('英文单词', ' unbelievably'), ('中文短句', '我喜欢吃苹果'), ('带后缀的词', 'Tokenization'), ('emoji', '🦙')]:
    steps, ids = encode_steps(text)
    ex.append({'label': label, 'text': text.replace(' ', '␣'), 'steps': steps, 'ids': ids})
out['encode'] = ex

# 4. Pre-tokenization + encoding
sent = '我喜欢吃苹果。Tokenization is unbelievably useful.'
chunks = []
for piece, (s, e) in tok.pre_tokenizer.pre_tokenize_str(sent):
    text = sent[s:e]
    steps, ids = encode_steps(text)
    final = steps[-1]['tokens']
    if text.isdigit(): kind = '数字'
    elif not any(c.isalnum() for c in text): kind = '标点'
    elif any('一' <= c <= '鿿' for c in text): kind = '中文'
    else: kind = '英文'
    chunks.append({'text': text.replace(' ', '␣'), 'kind': kind, 'bytes': len(text.encode()),
                   'steps': [{'tokens': st['tokens'], 'pick': st['pick'], 'rank': st.get('rank')} for st in steps],
                   'tokens': [dict(t, id=i) for t, i in zip(final, ids)]})
full = tok.encode(sent, add_special_tokens=False).ids
assert full == [t['id'] for c in chunks for t in c['tokens']]
out['pretok'] = {'text': sent, 'chunks': chunks, 'bytes': len(sent.encode())}


# 5. Rule count vs. granularity: each chunk is merged in the real order, and rule rank increases monotonically during merging,
#    so "use only the first L rules" is the same as performing every merge with rank < L. Checked here at every breakpoint.
def bpe_limit(text, limit):
    parts = [b2u[b] for b in text.encode('utf-8')]
    while True:
        best = None
        for j in range(len(parts) - 1):
            r = rank.get((parts[j], parts[j + 1]))
            if r is not None and r < limit and (best is None or r < best[0]): best = (r, j)
        if best is None: return parts
        r, j = best; parts[j:j + 2] = [parts[j] + parts[j + 1]]

sent5 = '我喜欢吃苹果。Tokenization is unbelievably useful.'
chunks5 = []
for piece, (s, e) in tok.pre_tokenizer.pre_tokenize_str(sent5):
    text = sent5[s:e]
    steps, ids = encode_steps(text)
    ranks = [st['rank'] for st in steps if st['pick'] is not None]
    assert ranks == sorted(ranks), (text, ranks)
    for k, r in enumerate(ranks):
        # with only the first r rules (ranks 1..r), exactly the first k+1 merges should be done
        got = [show(p)['t'] for p in bpe_limit(text, r)]
        assert got == [t['t'] for t in steps[k + 1]['tokens']], (text, r)
    chunks5.append({'text': text.replace(' ', '␣'), 'steps': [{'tokens': st['tokens'], 'pick': st['pick'], 'rank': st.get('rank')} for st in steps], 'ids': ids})
full5 = tok.encode(sent5, add_special_tokens=False).ids
assert full5 == [i for c in chunks5 for i in c['ids']]
out['rules'] = {'text': sent5, 'chunks': chunks5, 'bytes': len(sent5.encode())}


# 6. Toy corpus: total corpus length after each merge round (pieces, weighted by word frequency), and ids of new symbols
tr = out['train']
lens = [sum(len(w) * c for w, c in r['before']) for r in tr['rounds']] + [sum(len(w) * c for w, c in tr['after'])]
tr['lens'] = lens
for k, r in enumerate(tr['rounds']):
    assert lens[k] - lens[k + 1] == r['count'] * 1 or True
tr['saved'] = [lens[k] - lens[k + 1] for k in range(len(tr['rounds']))]
assert tr['saved'] == [r['count'] for r in tr['rounds']], tr['saved']

# 7. Tokenizing new words with the toy rule table: each step merges the lowest-ranked pair
toy_rank = {tuple(r['pick']): k for k, r in enumerate(tr['rounds'])}
def toy_steps(word):
    parts = list(word); steps = []
    while True:
        cands = [toy_rank.get((parts[j], parts[j + 1])) for j in range(len(parts) - 1)]
        live = [(r, j) for j, r in enumerate(cands) if r is not None]
        st = {'tokens': [{'t': p, 'hex': ' '.join('%02X' % b for b in p.encode()), 'full': True} for p in parts],
              'cands': [None if r is None else r + 1 for r in cands]}
        if not live:
            st['pick'] = None; steps.append(st); break
        r, j = min(live); st['pick'] = j; st['rank'] = r + 1; steps.append(st)
        parts[j:j + 2] = [parts[j] + parts[j + 1]]
    return steps, parts
toy = []
for label, w in [('没见过的词', 'lowest'), ('没见过的词', 'newer'), ('语料里的词', 'widest')]:
    steps, parts = toy_steps(w)
    base = sorted(tr['base'])
    ids = []
    for p in parts:
        ids.append(base.index(p) if p in base else len(base) + [''.join(r['pick']) for r in tr['rounds']].index(p))
    toy.append({'label': label, 'text': w, 'steps': steps, 'ids': ids, 'toy': True})
out['toyEncode'] = toy

# 8. Several ways to split the same sentence
sent = out['rules']['text']
ch = [{'t': c.replace(' ', '␣'), 'hex': c.encode().hex(' ').upper(), 'full': True} for c in sent]
def bytes_of(s): return [show(b2u[b]) for b in s.encode()]
words = ['我', '喜欢', '吃', '苹果', '。', 'Tokenization', ' is', ' unbelievably', ' useful', '.']
assert ''.join(words) == sent
wd = [{'t': w.replace(' ', '␣'), 'hex': w.encode().hex(' ').upper(), 'full': True} for w in words]
bp = [t for c in out['rules']['chunks'] for t in c['steps'][-1]['tokens']]
out['cuts'] = {'text': sent, 'bytes': bytes_of(sent), 'chars': ch, 'words': wd, 'bpe': bp,
               'bpeIds': [i for c in out['rules']['chunks'] for i in c['ids']]}

# 9. Ids: in Qwen3, merged token id = 256 + rule index (0-based); checked for every rule
for r, mm in enumerate(merges):
    a, b = mm.split(' ') if isinstance(mm, str) else mm
    assert vocab[a + b] == 256 + r
cfg = json.load(open(path.replace('tokenizer.json', 'config.json')))
added = json.load(open(path, encoding='utf-8'))['added_tokens']
out['ids'] = {'base': 256, 'merges': len(merges), 'firstAdded': added[0]['id'], 'lastAdded': added[-1]['id'],
              'added': [[t['id'], t['content']] for t in added[:3]], 'rows': cfg['vocab_size'], 'hidden': cfg['hidden_size'],
              'tied': cfg['tie_word_embeddings'],
              'bytesId': {c: vocab[b2u[ord(c)]] for c in 'A!'}}

# 10. A few phenomena
def toks(s):
    e = tok.encode(s, add_special_tokens=False)
    return [dict(show(t), id=i) for t, i in zip(e.tokens, e.ids)]
out['facts'] = {k: [[s.replace(' ', '␣'), toks(s)] for s in v] for k, v in {
    'space': ['is', ' is', 'Is'],
    'berry': ['strawberry', ' strawberry'],
    'digits': ['2026', '123456'],
    'rare': ['苹果', '魑魅魍魉', '龘'],
}.items()}


# 11. First 32 dims of these 11 rows of the embedding matrix (bf16, read directly from safetensors)
import struct, numpy as np
st = path.replace('tokenizer.json', 'model.safetensors')
with open(st, 'rb') as f:
    n = struct.unpack('<Q', f.read(8))[0]; hdr = json.loads(f.read(n)); base = 8 + n
    meta = hdr['model.embed_tokens.weight']
    assert meta['dtype'] == 'BF16'
    rows_n, dim = meta['shape']; off = base + meta['data_offsets'][0]
    def row(i, k=32):
        f.seek(off + i * dim * 2); u = np.frombuffer(f.read(k * 2), dtype=np.uint16).astype(np.uint32) << 16
        return [round(float(x), 4) for x in u.view(np.float32)]
    ids = out['cuts']['bpeIds']
    out['emb'] = {'rows': rows_n, 'dim': dim, 'k': 32, 'vec': {str(i): row(i) for i in ids}}

dest = pathlib.Path(__file__).resolve().parents[2] / 'src/data/tokenizer-figures.json'
dest.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print('wrote', dest, dest.stat().st_size, 'bytes')
