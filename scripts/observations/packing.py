from pathlib import Path
import json

records = json.loads(Path('@records.json').read_text())
for method in ('gptq', 'awq'):
    config = json.loads((Path(method)/'config.json').read_text())
    q = config['quantization_config']
    tensors = records['tensors'][method]
    key = 'model.layers.0.self_attn.q_proj.qweight'
    rows, cols = tensors[key]['shape']
    assert tensors[key]['dtype'] == 'I32'
    assert rows*cols*32 == config['hidden_size']**2*q['bits']
    print(q['quant_method'], rows, cols, rows*cols*4)
