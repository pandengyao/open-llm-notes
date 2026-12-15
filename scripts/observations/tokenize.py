import json
from pathlib import Path
from transformers import AutoTokenizer

folder = Path('text')
bpe = json.loads((folder/'tokenizer.json').read_text())['model']
vocab = json.loads((folder/'vocab.json').read_text())
merges = (folder/'merges.txt').read_text().splitlines()[1:]
assert bpe['vocab'] == vocab
assert [' '.join(m) for m in bpe['merges']] == merges
print(len(vocab), len(merges), vocab['Token'])
print([merges.index(p)+1 for p in ('e n', 'o k', 'ok en', 'T oken')])

tok = AutoTokenizer.from_pretrained(
    str(folder), local_files_only=True, trust_remote_code=False)
msg = [{'role': 'user', 'content': '我喜欢吃苹果。'}]
text = tok.apply_chat_template(msg, tokenize=False,
    add_generation_prompt=True, enable_thinking=False)
ids = tok.encode(text, add_special_tokens=False)
assert tok.decode(ids, skip_special_tokens=False) == text
print(repr(text))
print(ids)
