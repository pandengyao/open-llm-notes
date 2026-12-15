import json
from pathlib import Path

idx = json.loads(Path('vl/model.safetensors.index.json').read_text())
rows = json.loads(Path('@records.json').read_text())['tensors']['vl']
print(len(idx['weight_map']), idx['metadata']['total_size'])
for key in ['visual.merger.mlp.2.weight',
            'model.layers.0.self_attn.k_proj.weight']:
    row = rows[key]
    print(idx['weight_map'][key], row['shape'], row['dtype'])
