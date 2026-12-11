"""Generate the tutorial assets from the two pinned official tokenizer.json files.

Run: python3 scripts/tokenizer/tutorial_data.py QWEN_TOKENIZER BERT_TOKENIZER
The Python tokenizers 0.21.4 reference is used only at generation time.
"""
import gzip
from hashlib import sha256
import json
from pathlib import Path
import sys

from tokenizers import Regex, Tokenizer
from tokenizers.pre_tokenizers import Split

import bpe_ladder

ROOT = Path(__file__).resolve().parents[2]
WIDGET = ROOT / "src/components/widgets/tokenizer"
PUBLIC = ROOT / "public/tokenizer-data"
PRESETS = ["大语言模型", "人工智能", "人工智能正在改变世界", "模型42，启动！",
           "Hello, 世界! 👋", "龘", "Tokenization isn't trivial.", "👋",
           "模型", "智能", "模型模型", bpe_ladder.EXAMPLES[7]]
EDGE_CASES = ["模型2026？新模型", "e\u0301 Café\r\n人工 智能", "你好🙂夕\u200d雨",
              "123  \r\n英語  বাংলা", "👩‍💻1️⃣ 🧑🏽‍🚀", "・한글 日本語",
              "  Hello\tWORLD\n", "a\u00a0b\x85c\ufeffd\x1fe", "<|im_start|>助手<think>",
              "[MASK] cafés", "a\U0001343ab\u0085c\U00011a42d", "it's I'S 'ſ WILL'D", "𠀀🫩\u0000", "$²𐌀", "x" * 101, "", " \t\n"]


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n")


def compact_asset(name, value):
    (PUBLIC / name).write_bytes(gzip.compress(
        json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode(), mtime=0))


def range_source(ranges):
    def escaped(value):
        return r"\u{" + format(value, "x") + "}"
    return "".join(escaped(a) + ("-" + escaped(b) if a != b else "") for a, b in ranges)


def ranges_for(points):
    ranges = []
    for point in points:
        if ranges and point == ranges[-1][1] + 1:
            ranges[-1][1] = point
        else:
            ranges.append([point, point])
    return range_source(ranges)


def class_source(category):
    # Capture the reference regex engine's Unicode property ranges.
    parts = "".join(chr(i) for i in range(0x110000) if not 0xD800 <= i < 0xE000)
    splitter = Split(Regex(r"\p{" + category + "}+"), "removed", invert=True)
    ranges = []
    for matched, _ in splitter.pre_tokenize_str(parts):
        start, end = ord(matched[0]), ord(matched[-1])
        if start <= 0xD7FF < end:
            ranges.append((start, 0xD7FF))
            start = 0xE000
        ranges.append((start, end))
    return range_source(ranges)


def bert_classes(bert):
    # Sample the reference implementations so JS and Rust use the same
    # Unicode tables even when the browser upgrades its Unicode version.
    removed, whitespace, cjk, punctuation = [], [], [], []
    for i in range(0x110000):
        if 0xD800 <= i < 0xE000:
            continue
        c = chr(i)
        normalized = bert.normalizer.normalize_str(c)
        if not normalized:
            removed.append(i)
        elif normalized == " ":
            whitespace.append(i)
        elif normalized == " " + c + " ":
            cjk.append(i)
        elif len(bert.pre_tokenizer.pre_tokenize_str("a" + c + "b")) == 3:
            punctuation.append(i)
    return [ranges_for(points) for points in (removed, whitespace, cjk, punctuation)]


def spans(encoding, text):
    offsets = [0]
    for char in text:
        offsets.append(offsets[-1] + len(char.encode()))
    return [dict(id=i, text=t, start=offsets[a], end=offsets[b])
            for i, t, (a, b) in zip(encoding.ids, encoding.tokens, encoding.offsets)]


def main(qwen_path, bert_path):
    pinned = {
        qwen_path: "aeb13307a71acd8fe81861d94ad54ab689df773318809eed3cbe794b4492dae4",
        bert_path: "f4a4d5bf7301717e261fafbe26e1eb967f6ba4cb3ae0ab7a29f4642ec229f386",
    }
    for path, digest in pinned.items():
        if sha256(path.read_bytes()).hexdigest() != digest:
            raise ValueError(f"{path} does not match the pinned file listed in tokenizer-data/NOTICE.txt")
    qwen = Tokenizer.from_file(str(qwen_path))
    bert = Tokenizer.from_file(str(bert_path))
    bpe_ladder.EXAMPLES = list(dict.fromkeys(PRESETS + bpe_ladder.EXAMPLES))
    fixture = bpe_ladder.export(qwen_path)
    fixture["wordpieces"] = {s: spans(bert.encode(s, add_special_tokens=False), s) for s in PRESETS}
    write_json(WIDGET / "tutorial-fixtures.json", fixture)
    q_config = json.loads(qwen_path.read_text())
    b_config = json.loads(bert_path.read_text())
    qmodel = q_config["model"]
    alphabet = bpe_ladder.byte_alphabet()
    qvocab = qmodel["vocab"]
    byte_ids = [qvocab[s] for s in sorted(alphabet, key=alphabet.get)]
    merges = [[qvocab[a], qvocab[b], qvocab[a+b]] for a, b in qmodel["merges"]]
    PUBLIC.mkdir(parents=True, exist_ok=True)
    compact_asset("qwen3-c1899de.json.gz", {
        "byteIds": byte_ids, "merges": merges,
        "added": [[t["content"], t["id"]] for t in q_config["added_tokens"]],
        "classes": [class_source(c) for c in ["L", "N", "Space"]],
    })
    compact_asset("mbert-3f076fd.json.gz", {
        "vocab": b_config["model"]["vocab"],
        "added": [[t["content"], t["id"]] for t in b_config["added_tokens"]],
        "classes": bert_classes(bert),
    })
    tests = []
    for s in PRESETS + EDGE_CASES:
        norm = qwen.normalizer.normalize_str(s)
        encoding = qwen.encode(s, add_special_tokens=False)
        added = {v["id"] for v in q_config["added_tokens"]}
        parts = [t.encode() if i in added else bytes(alphabet[c] for c in t)
                 for i, t in zip(encoding.ids, encoding.tokens)]
        assert b"".join(parts) == norm.encode()
        tests.append(dict(input=s, text=norm, ids=encoding.ids, hex=[p.hex() for p in parts],
                          wordpieces=spans(bert.encode(norm, add_special_tokens=False), norm)))
    write_json(ROOT / "scripts/tokenizer/tutorial-cases.json", tests)


if __name__ == "__main__":
    main(*(Path(arg) for arg in sys.argv[1:]))
