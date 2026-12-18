import json
from pathlib import Path

file = Path("deep/model.safetensors.index.json")
shards = json.loads(file.read_text())["weight_map"]
print(len(set(shards.values())))
print(shards["model.embed_tokens.weight"])
print(shards["lm_head.weight"])
