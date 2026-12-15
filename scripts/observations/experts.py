import json
from pathlib import Path

c = json.loads(Path('deep/config.json').read_text())
index = json.loads(Path('deep/model.safetensors.index.json').read_text())
for i in (2, 3):
    prefix = f'model.layers.{i}.mlp.experts.'
    found = {name[len(prefix):].split('.')[0]
             for name in index['weight_map'] if name.startswith(prefix)}
    print(i, len(found))
dense = c['first_k_dense_replace']
assert len(found) == c['n_routed_experts']
print(c['num_hidden_layers']-dense, c['num_experts_per_tok'])
