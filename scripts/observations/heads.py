import json
from pathlib import Path

cfg = json.loads(Path('text/config.json').read_text())
hq, hk = cfg['num_attention_heads'], cfg['num_key_value_heads']
d, w = cfg['head_dim'], cfg['hidden_size']
for match, n in [('q', hq), ('k', hk), ('v', hk)]:
    key = f'model.layers.0.self_attn.{match}_proj.weight'
    t = json.loads(Path('@records.json').read_text())['tensors']['text'][key]
    assert t['shape'] == [n*d, w]
    print(match, t['shape'], t['dtype'])
print('KV bytes/token:', 2*cfg['num_hidden_layers']*hk*d*2)
