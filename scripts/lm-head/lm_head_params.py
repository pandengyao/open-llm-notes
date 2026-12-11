# How many parameters the output layer has, and how much sharing it with the input table saves.
# Numbers come from each model's public config.json fields (vocab_size, hidden_size, tie_word_embeddings),
# plus the total parameter counts stated in MoE model READMEs. Plain multiplication, no framework.
# Usage: python3 -I lm_head_params.py
import json

def emb(vocab, d):
    return vocab * d

def show(name, vocab, d, tie, total=None, note=''):
    e = emb(vocab, d)
    print(f'{name}')
    print(f'  vocab {vocab:,} × hidden {d:,} = {e/1e6:.2f}M params (one table)')
    if tie:
        print(f'  input table and output head share one table: counted once, {e/1e6:.2f}M')
    else:
        print(f'  separate input table and output head: {2*e/1e6:.2f}M')
    if total:
        print(f'  {e*(1 if tie else 2)/total*100:.1f}% of {total} total params')
    if note:
        print(f'  {note}')
    print()

# Qwen3-0.6B-Base: config.json has vocab_size 151936, hidden_size 1024, tie_word_embeddings true
show('Qwen3-0.6B (tie_word_embeddings = true)', 151936, 1024, True, 0.6e9)
# Qwen3.8-Flash-Next: the README lists Token Embedding 248320, Hidden 2560, 125B total params (n-gram tables counted separately)
show('Qwen3.8-Flash-Next (125B non-MoE main body)', 248320, 2560, False, 125e9,
     'tie_word_embeddings is false in the config; the 125B excludes the 51B n-gram tables and the 4B MTP')
# DeepSeek-V3: the config has vocab_size 129280, hidden 7168, tie_word_embeddings false (the README doesn't mention sharing)
show('DeepSeek-V3', 129280, 7168, False, 671e9)

# how large one 151936 × 1024 BF16 table is
print('Qwen3-0.6B, size of one table in BF16: %.2f GB' % (151936*1024*2/1e9))
