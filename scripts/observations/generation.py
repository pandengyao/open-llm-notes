from pathlib import Path
import json

root = Path('text')
model = json.loads((root/'config.json').read_text())
gen = json.loads((root/'generation_config.json').read_text())
print(model['eos_token_id'], gen['eos_token_id'])
print(gen['do_sample'], gen['temperature'], gen['top_k'], gen['top_p'])
stop = set(gen['eos_token_id'])
assert gen['pad_token_id'] in stop
