# Exports data for SamplingLoop.svelte: takes a prompt from the results of greedy_loop.py,
# splits the greedy output and the three sampled outputs by the token sequence as generated, and marks tokens whose trailing 4-gram has appeared earlier.
# Uses the token ids saved by greedy_loop.py directly (no decode-then-encode: re-encoding may differ from the generated sequence;
# e.g. the 3rd sample for the prompt "从前有一座山，山上有一座庙。" has only 158 tokens after re-encoding). Marks and repetition rate are computed from the same ids:
#   repetition rate = marked tokens / all generated tokens (160), which must match rep4 from greedy_loop.py, otherwise an error is raised.
# One Chinese character may be split across several tokens, and decoding them individually yields "�": such tokens are merged into one displayed piece,
# and the piece counts as a repeat if any of its tokens is marked; hits are still counted in tokens.
# Usage: python3 -I loop_export.py <model dir (tokenizer only)> <sampling-greedy.json> <output json>
import json
import sys

from transformers import AutoTokenizer

tok = AutoTokenizer.from_pretrained(sys.argv[1])
d = json.load(open(sys.argv[2], encoding='utf-8'))
PICK = ['我昨天在书店买了一本', '从前有一座山，山上有一座庙。']


def mark(ids):
    seen, rep = set(), []
    for i in range(len(ids)):
        hit = False
        if i >= 3:
            g = tuple(ids[i - 3:i + 1])
            hit = g in seen
            seen.add(g)
        rep.append(hit)
    return rep


def pieces(ids, rep):
    # decode cumulatively token by token and take the newly added text; when a complete character can't be decoded yet, hold it and merge with the following tokens
    out, start, prev = [], 0, ''
    for i in range(len(ids)):
        cur = tok.decode(ids[:i + 1])
        if cur.endswith('\ufffd') and i < len(ids) - 1:
            continue
        out.append([cur[len(prev):], int(any(rep[start:i + 1]))])
        start, prev = i + 1, cur
    assert ''.join(w for w, _ in out) == tok.decode(ids)
    return out


out = {'model': d['model'], 'newTokens': d['newTokens'], 'sampling': d['sampling'], 'rows': []}
for r in d['rows']:
    if r['prompt'] not in PICK:
        continue
    runs = [{'id': 'greedy', 'ids': r['greedy']['ids'], 'rep4': r['greedy']['rep4']}] + \
           [{'id': f"s{s['seed']}", 'ids': s['ids'], 'rep4': s['rep4']} for s in r['sampled']]
    row = {'prompt': r['prompt'], 'loopMeanP': r['greedy']['loopMeanP'], 'runs': []}
    for run in runs:
        ids = run['ids']
        rep = mark(ids)
        hits = sum(rep)
        rate = hits / len(ids)
        assert abs(round(rate, 4) - run['rep4']) < 1e-9, (r['prompt'], run['id'], rate, run['rep4'])
        toks = pieces(ids, rep)
        print(r['prompt'], run['id'], len(ids), 'tokens,', hits, 'marked, repetition rate', round(rate, 4), ', shown as', len(toks), 'pieces')
        row['runs'].append({'id': run['id'], 'n': len(ids), 'hits': hits, 'rep4': round(rate, 4), 'toks': toks})
    out['rows'].append(row)
json.dump(out, open(sys.argv[3], 'w'), ensure_ascii=False, separators=(',', ':'))
