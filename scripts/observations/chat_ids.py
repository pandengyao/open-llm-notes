import json
from pathlib import Path
from jinja2.sandbox import ImmutableSandboxedEnvironment
from tokenizers import Tokenizer

config = json.loads(Path("text/tokenizer_config.json").read_text())
env = ImmutableSandboxedEnvironment(trim_blocks=True, lstrip_blocks=True)
template = env.from_string(config["chat_template"])
prompt = template.render(
    messages=[{"role": "user", "content": "我喜欢吃苹果"}],
    add_generation_prompt=True,
    enable_thinking=False,
)
t = Tokenizer.from_file("text/tokenizer.json")
ids = t.encode(prompt, add_special_tokens=False).ids
assert t.decode(ids, skip_special_tokens=False) == prompt
print(repr(prompt))
print(ids)
