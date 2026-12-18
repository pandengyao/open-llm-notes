import tokenizers as tk

t = tk.Tokenizer.from_file(
    "tokenizer.json"
)
ids = t.encode(
    "我喜欢吃苹果",
    add_special_tokens=False,
).ids
for i in ids:
    print(t.decode([i]), i)
