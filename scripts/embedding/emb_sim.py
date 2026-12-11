#!/usr/bin/env python3
"""Measured numbers for the Embedding page: cosine similarities and nearest neighbors among a few groups of words in Qwen3-0.6B-Base's input embedding table.

Standard library + numpy only. Downloads only the model.embed_tokens.weight slice of model.safetensors (about 311 MB, BF16),
not the whole model. The tokenizer uses the tokenizers library (only to map words to ids; without it, the vocab in tokenizer.json would work too).

  python3 emb_sim.py download <dir>   # download the embedding table to <dir>/embed.bin
  python3 emb_sim.py stats <dir>      # similarity matrix, nearest neighbors, mean cosine of random pairs, random-init control
  python3 emb_sim.py unused <dir>     # rows that are never read: how many are bit-identical to the padding row, and which tokens they are
  python3 emb_sim.py export <dir>     # export embed-table.json for the EmbedTable.svelte interactive figure
The TOKENIZER environment variable points to Qwen3-0.6B-Base's tokenizer.json (if unset, Qwen3-0.6B's from the HF cache is used; regular entries are identical).

Mirror: https://hf-mirror.com by default; set the HF_ENDPOINT environment variable to https://huggingface.co to change it.
"""
import json, os, struct, subprocess, sys
import numpy as np

REPO = "Qwen/Qwen3-0.6B-Base"
EP = os.environ.get("HF_ENDPOINT", "https://hf-mirror.com")
URL = f"{EP}/{REPO}/resolve/main/model.safetensors"
WORDS = ["猫", "狗", "兔", "书", "纸", "笔", "北京", "上海", "苹果", "香蕉", "红色", "蓝色"]


def rng(a, b):
    r = subprocess.run(["curl", "-sL", "--max-time", "600", "-r", f"{a}-{b}", URL], capture_output=True)
    return r.stdout


def download(d):
    n = struct.unpack("<Q", rng(0, 7)[:8])[0]
    head = json.loads(rng(8, 8 + n - 1)[:n])
    t = head["model.embed_tokens.weight"]
    s, e = t["data_offsets"]
    a, b = 8 + n + s, 8 + n + e - 1
    json.dump({"shape": t["shape"], "dtype": t["dtype"], "tied_lm_head": "lm_head.weight" not in head}, open(f"{d}/embed.json", "w"))
    out = f"{d}/embed.bin"
    total = b - a + 1
    for _ in range(100):
        size = os.path.getsize(out) if os.path.exists(out) else 0
        if size >= total:
            break
        chunk = rng(a + size, b)
        if len(chunk) > 1000:
            open(out, "ab").write(chunk)
    print("download complete", os.path.getsize(out), "/", total, "bytes;", open(f"{d}/embed.json").read())


def load(d):
    meta = json.load(open(f"{d}/embed.json"))
    a = np.fromfile(f"{d}/embed.bin", dtype=np.uint16).reshape(meta["shape"])
    return (a.astype(np.uint32) << 16).view(np.float32)  # BF16 -> float32


def ids_of(words):
    from tokenizers import Tokenizer
    import glob
    p = os.environ.get("TOKENIZER") or sorted(glob.glob(os.path.expanduser("~/.cache/huggingface/hub/models--Qwen--Qwen3-0.6B/snapshots/*/tokenizer.json")))[0]
    tk = Tokenizer.from_file(p)
    out = []
    for w in words:
        ids = tk.encode(w).ids
        assert len(ids) == 1, (w, ids)
        out.append(ids[0])
    return tk, out


def stats(d):
    E = load(d)
    V = 151643  # entries that actually exist in the tokenizer; rows beyond this have no corresponding token
    En = E / np.linalg.norm(E, axis=1, keepdims=True)
    tk, ids = ids_of(WORDS)
    S = En[ids] @ En[ids].T
    print("similarity matrix (rows and columns in WORDS order):")
    print(json.dumps([[round(float(x), 3) for x in r] for r in S], ensure_ascii=False))
    g = np.random.default_rng(0)
    sel = g.integers(0, V, 4000)
    sub = En[sel]
    m = sub @ sub.T
    off = m[~np.eye(len(sel), dtype=bool)]
    print("mean pairwise cosine among 4000 random tokens %.3f" % off.mean())
    nb = {}
    for w, i in zip(WORDS, ids):
        sims = En[:V] @ En[i]
        top = []
        for j in np.argsort(-sims)[1:40]:
            s = tk.decode([int(j)])
            if s.strip() and "�" not in s:
                top.append([s, round(float(sims[j]), 2)])
            if len(top) == 5:
                break
        nb[w] = top
    print("nearest neighbors over the full vocab:", json.dumps(nb, ensure_ascii=False))
    # control: pairwise cosine distribution for a random init of the same shape (normal, 1024 dims)
    R = g.standard_normal((len(WORDS), E.shape[1])).astype(np.float32)
    Rn = R / np.linalg.norm(R, axis=1, keepdims=True)
    print("random init (standard normal, illustrative):", json.dumps([[round(float(x), 3) for x in r] for r in Rn @ Rn.T]))
    print("in theory, the cosine std of random directions in 1024 dims is about 1/sqrt(1024) = %.3f" % (1 / np.sqrt(E.shape[1])))
    print("row vector norm: median %.3f" % np.median(np.linalg.norm(E[:V], axis=1)))


def unused(d):
    """Rows of the vocab that are never read. vocab_size 151,936 > actual entries: rows after the last special token correspond to no token
    (the Base tokenizer has 22 special tokens, the last being id 151,664, followed by 271 rows; the chat version has 26, followed by 267 rows).
    The tokenizer's normalizer is NFC, so CJK compatibility ideographs (U+F900-U+FAFF) are first replaced by the standard characters, and their tokens can never be produced either.
    The measurement basis is whichever tokenizer TOKENIZER points to; this page uses Qwen3-0.6B-Base's."""
    import unicodedata
    E = load(d)
    pad = E[151700]
    same = np.where(np.abs(E - pad).max(1) == 0)[0]
    tk, _ = ids_of([])
    n_tok = tk.get_vocab_size(with_added_tokens=True)  # regular entries + special tokens, ids 0..n_tok-1
    filler = np.arange(n_tok, E.shape[0])
    print("rows bit-identical to row 151700 (a padding row): %d" % len(same))
    print("  padding rows with no token (id >= %d): %d in total, %d identical; not identical: %s" % (
        n_tok, len(filler), np.isin(filler, same).sum(), filler[~np.isin(filler, same)].tolist()))
    print("  special tokens (ids 151643..%d): %d, of which %d identical" % (n_tok - 1, n_tok - 151643, ((same >= 151643) & (same < n_tok)).sum()))
    print("  regular entries (id < 151643) identical: %d rows:" % (same < 151643).sum())
    for i in same[same < 151643]:
        s_ = tk.decode([int(i)])
        print("  %d %r U+%04X -> U+%04X after NFC" % (i, s_, ord(s_), ord(unicodedata.normalize("NFC", s_))))
    nrm = np.linalg.norm(E, axis=1)
    mu = E[:151643].mean(0)
    print("padding row norm %.3f; median norm of regular entries %.3f; cosine between padding row and mean direction of the table %.2f" % (
        nrm[151700], np.median(nrm[:151643]), pad @ mu / np.linalg.norm(pad) / np.linalg.norm(mu)))


def export(d):
    E = load(d)
    V = 151643
    En = E / np.linalg.norm(E, axis=1, keepdims=True)
    tk, ids = ids_of(WORDS)
    S = En[ids] @ En[ids].T
    g = np.random.default_rng(0)
    sel = g.integers(0, V, 4000)
    m = En[sel] @ En[sel].T
    rnd_mean = float(m[~np.eye(len(sel), dtype=bool)].mean())
    R = g.standard_normal((len(WORDS), E.shape[1])).astype(np.float32)
    Rn = R / np.linalg.norm(R, axis=1, keepdims=True)
    nb = []
    for i in ids:
        sims = En[:V] @ En[i]
        top = []
        for j in np.argsort(-sims)[1:60]:
            s_ = tk.decode([int(j)])
            if s_.strip() and "�" not in s_:
                top.append([s_, round(float(sims[j]), 2)])
            if len(top) == 5:
                break
        nb.append(top)
    out = {"words": WORDS, "groups": [0, 0, 0, 1, 1, 1, 2, 2, 3, 3, 4, 4],
           "trained": [[round(float(x), 3) for x in r] for r in S],
           "random": [[round(float(x), 3) for x in r] for r in Rn @ Rn.T],
           "neighbors": nb, "randomPairMean": round(rnd_mean, 3), "dim": int(E.shape[1])}
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../src/components/widgets/embed-table.json")
    json.dump(out, open(path, "w"), ensure_ascii=False, separators=(",", ":"))
    print("wrote", os.path.normpath(path), os.path.getsize(path), "bytes")


if __name__ == "__main__":
    {"download": download, "stats": stats, "unused": unused, "export": export}[sys.argv[1]](sys.argv[2])
