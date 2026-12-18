"""Run with tokenizers==0.23.2 and Qwen/Qwen3-0.6B's tokenizer.json in the working directory."""
import json
from hashlib import sha256
from pathlib import Path
from tokenizers import Tokenizer

raw = Path('tokenizer.json').read_bytes()
assert sha256(raw).hexdigest() == 'aeb13307a71acd8fe81861d94ad54ab689df773318809eed3cbe794b4492dae4'
tok = Tokenizer.from_str(raw.decode())


def encode(text, tokenizer=tok):
    return tokenizer.encode(text, add_special_tokens=False).ids


text = '我喜欢吃苹果'
joined = encode('我') + encode('喜欢吃苹果')
decoded = tok.decode(joined, skip_special_tokens=False)
whole = encode(decoded)
assert decoded == text == tok.decode(whole)
assert encode(tok.decode(whole)) == whole
assert joined == [35946, 115844, 104167]
assert whole == [109366, 99405, 104167]
print(joined, decoded, whole)

# Teaching intervention: change only the order of two rules, not the vocabulary.
model = json.loads(raw)
rules = model['model']['merges']
vocab = model['model']['vocab']
i, j = 109111 - 1, 115589 - 1
for index in (i, j):
    a, b = rules[index]
    print(index + 1, [tok.decode([vocab[x]]) for x in (a, b)], vocab[a + b])
rules[i], rules[j] = rules[j], rules[i]
control = Tokenizer.from_str(json.dumps(model, ensure_ascii=False))
assert control.get_vocab() == tok.get_vocab()
assert encode(text, control) == joined
suffix = '。Tokenization is unbelievably useful.'
for tokenizer in (tok, control):
    ids = encode(text + suffix, tokenizer)
    assert len(ids) == 11 and tokenizer.decode(ids) == text + suffix
    print(ids)
