import json
from pathlib import Path

def inspect(key):
    folder = Path(key)
    config = json.loads((folder / "config.json").read_text())
    assert config["tie_word_embeddings"] is True
    header = json.loads((folder / "@header").read_text())
    header.pop("__metadata__", None)
    return header

base, chat = inspect("text-base"), inspect("text")
assert chat.keys() - base.keys() == {"lm_head.weight"}
assert base.keys() <= chat.keys()
assert all(base[k]["shape"] == chat[k]["shape"] for k in base)
for k in ["lm_head.weight", "model.embed_tokens.weight"]:
    t = chat[k]
    print(k, t["dtype"], t["shape"], t["data_offsets"])
