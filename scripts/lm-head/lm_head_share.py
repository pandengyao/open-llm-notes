# What share of parameters, and of per-token matrix multiplication, the output layer (vocab × hidden dim) accounts for in several models.
# Vocab and hidden dim come from each model's config.json (vocab_size, hidden_size, tie_word_embeddings); total and activated params come from READMEs;
# Qwen3-0.6B's total is counted tensor by tensor from the safetensors headers (when a model directory is passed).
# "Per-token matrix multiplication" is estimated as "the number of weights each token is multiplied by": dense model = total params − the lookup-only input table;
# MoE = activated params from the README. Attention scoring (q·k) and the lookup itself are not counted.
# Usage: python3 -I lm_head_share.py [Qwen3-0.6B-Base model dir]
import json
import pathlib
import struct
import sys


def count_safetensors(d):
    n = 0
    for f in pathlib.Path(d).glob('*.safetensors'):
        with open(f, 'rb') as fh:
            h = json.loads(fh.read(struct.unpack('<Q', fh.read(8))[0]))
        for k, v in h.items():
            if k != '__metadata__':
                p = 1
                for s in v['shape']:
                    p *= s
                n += p
    return n


q06 = count_safetensors(sys.argv[1]) if len(sys.argv) > 1 else 596_049_920
print(f'parameter count in Qwen3-0.6B-Base safetensors {q06:,}')

# (name, vocab, hidden, tie, total params, activated params or None, source)
M = [
    ('Qwen3-0.6B', 151936, 1024, True, q06, None, 'counted from safetensors'),
    ('Gemma 4 31B', 262144, 5376, True, 30.7e9, None, 'README: 30.7B (includes ~550M vision encoder)'),
    ('Qwen3.8-27B', 248320, 5120, False, 27e9, None, 'README: 27B'),
    ('gpt-oss-120b', 201088, 2880, False, 117e9, 5.1e9, 'README: 117B, 5.1B activated'),
    ('DeepSeek-V3', 129280, 7168, False, 671e9, 36.6e9, 'README_WEIGHTS: 671B, 36.6B activated (includes 0.9B output head)'),
]
for name, v, h, tie, tot, act, src in M:
    t = v * h
    tables = t if tie else 2 * t
    mm = act if act else tot - (0 if tie else t)  # dense: when shared, the one table is both lookup and output layer, so it is counted; when not shared, drop the lookup-only input table
    print(f'{name:14s} one table {t / 1e6:8.1f}M  {"shared  " if tie else "separate"}, tables are {tables / tot * 100:5.2f}% of params  '
          f'output layer is ~{t / mm * 100:5.1f}% of per-token matmul  {"untying would add" if tie else "tying would save"} {t / tot * 100:5.2f}%  [{src}]')
