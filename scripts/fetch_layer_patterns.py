"""Derive which attention type each layer uses from each model's config.json on Hugging Face, and write it to src/data/layer-patterns.json.

Usage (from the repo root): python3 -I scripts/fetch_layer_patterns.py
Standard library only, no dependencies to install. The rules live in each function, along with the config fields they rely on.

Optional environment variable HFCFG_DIR: when set, the script stays offline and reads configs from $HFCFG_DIR/{org}_{repo}.json (with / in the repo name replaced by _).
If a model's file is missing, its existing entry in layer-patterns.json is kept rather than deleted.
"""
import json
import os
import pathlib
import urllib.request

OUT = pathlib.Path(__file__).resolve().parent.parent / "src" / "data" / "layer-patterns.json"


HFCFG_DIR = os.environ.get("HFCFG_DIR")


def config(repo: str) -> dict:
    if HFCFG_DIR:
        f = pathlib.Path(HFCFG_DIR) / (repo.replace("/", "_") + ".json")
        if not f.is_file():
            raise FileNotFoundError(f)
        c = json.loads(f.read_text(encoding="utf-8"))
        return c.get("text_config", c)
    url = f"https://huggingface.co/{repo}/resolve/main/config.json"
    with urllib.request.urlopen(url, timeout=30) as r:
        c = json.load(r)
    return c.get("text_config", c)


def uniform(repo: str, part: str) -> list[str]:
    return [part] * config(repo)["num_hidden_layers"]


def qwen_hybrid(repo: str) -> list[str]:
    # Qwen3-Next / Qwen3.5: use layer_types if present; otherwise use full_attention_interval, where the last layer of every N is standard attention.
    c = config(repo)
    if c.get("layer_types"):
        return ["gqa" if t == "full_attention" else "gated-deltanet" for t in c["layer_types"]]
    n, k = c["num_hidden_layers"], c["full_attention_interval"]
    return ["gqa" if (i + 1) % k == 0 else "gated-deltanet" for i in range(n)]


def kimi_linear(repo: str) -> list[str]:
    # linear_attn_config.full_attn_layers / kda_layers are 1-based layer numbers.
    c = config(repo)
    la = c["linear_attn_config"]
    full = set(la["full_attn_layers"])
    return ["mla" if i + 1 in full else "kda" for i in range(c["num_hidden_layers"])]


def deepseek_v4(repo: str) -> list[str]:
    # The first num_hidden_layers entries of compress_ratios are the main-stack layers; the rest belong to MTP.
    # Official inference/model.py: ratio == 4 has an indexer (CSA), 128 does no selection (HCA), 0 is sliding window only.
    c = config(repo)
    names = {0: "swa", 4: "csa", 128: "hca"}
    return [names[r] for r in c["compress_ratios"][: c["num_hidden_layers"]]]


def layer_types(repo: str, names: dict[str, str]) -> list[str]:
    # Most recent configs give layer_types directly (sliding_attention / full_attention / linear_attention / deepseek_sparse_attention)
    return [names[t] for t in config(repo)["layer_types"]]


def inkling(repo: str) -> list[str]:
    # Inkling 2: local_layer_ids (0-based) are sliding-window layers with a 1024 window; the rest are global layers
    c = config(repo)
    local = set(c["local_layer_ids"])
    return ["swa" if i in local else "gqa" for i in range(c["num_hidden_layers"])]


def kimi_k3(repo: str) -> list[str]:
    # Kimi K3.1: linear_attn_config.kda_layers and dsa_config.dsa_layers are both 1-based layer numbers
    c = config(repo)
    kda = set(c["linear_attn_config"]["kda_layers"])
    return ["kda" if i + 1 in kda else "dsa" for i in range(c["num_hidden_layers"])]


def deepseek_v41(repo: str) -> list[str]:
    # V4.1-Flash (per the official inference/model.py): compress_ratios are compression ratios; 0 = sliding window only, r = r tokens compressed into 1 entry
    # (encoder layers 3-20 are 2; decoder layers 21-40 are 1, i.e. no compression).
    # The three CSA2 modes are determined by two layer-number lists (0-based):
    #   Full: in both kv_source_layer_ids and index_source_layer_ids; computes its own KV and index
    #   Reindex: only in index_source_layer_ids; borrows another layer's KV and does its own selection
    #   Reuse: in neither list; borrows both the KV and the selection result
    c = config(repo)
    kv, ix = set(c["kv_source_layer_ids"]), set(c["index_source_layer_ids"])
    out = []
    for i, r in enumerate(c["compress_ratios"][: c["num_hidden_layers"]]):
        if r == 0: out.append("swa")
        elif i in kv and i in ix: out.append("csa2-full")
        elif i in ix: out.append("csa2-reindex")
        else: out.append("csa2-reuse")
    return out


def qwen_flash_next(repo: str) -> list[str]:
    # Qwen3.8-Flash-Next: the README says 12 × (3 × Gated DeltaNet → 1 × Qwen Sparse Attention).
    # The config still calls these layers full_attention, but they carry an indexer (indexer_budget, indexer_compress_ratio): block-selecting sparse attention.
    return ["qsa" if t == "full_attention" else "gated-deltanet" for t in config(repo)["layer_types"]]


def ergo(repo: str) -> list[str]:
    # Amazon Ergo: the config has no layer_types. transformers' ErgoConfig.__post_init__ derives them from
    # (layer index + 1) % global_attention_every_n_layers: a nonzero remainder is a sliding_window layer, zero is a global layer.
    # Global layers use no positional encoding (full_attention in rope_parameters is None).
    c = config(repo)
    n, k = c["num_hidden_layers"], c["global_attention_every_n_layers"]
    return ["gqa" if (i + 1) % k == 0 else "swa" for i in range(n)]


def nemotron_h(repo: str) -> list[str]:
    # Nemotron-H: layers_block_type lists whether each block is mamba / attention / moe.
    # The layer strip only shows the step that processes the preceding context, so MoE-only blocks are dropped: mamba (Mamba-2 state-space layers) and attention (GQA) are kept in order.
    return [{"mamba": "mamba", "attention": "gqa"}[t] for t in config(repo)["layers_block_type"] if t != "moe"]


def minimax_m3(repo: str) -> list[str]:
    # MiniMax-M3: sparse_attention_config.sparse_attention_freq has one entry per layer; 1 = block-sparse (one block per sparse_block_size tokens,
    # selecting sparse_topk_blocks blocks), 0 = plain GQA. For M3.1-Flash all 60 entries are 1.
    c = config(repo)
    freq = c["sparse_attention_config"]["sparse_attention_freq"][: c["num_hidden_layers"]]
    return ["block-sparse" if f else "gqa" for f in freq]


def mimo_v2(repo: str) -> list[str]:
    # MiMo-V2: hybrid_layer_pattern has one entry per layer; 1 = sliding window (sliding_window), 0 = global attention.
    c = config(repo)
    return ["swa" if t else "gqa" for t in c["hybrid_layer_pattern"][: c["num_hidden_layers"]]]


def step5(repo: str) -> list[str]:
    # Step-5: layer_types has 95 entries; the first num_hidden_layers (92) are the main stack, the last 3 belong to MTP (num_nextn_predict_layers).
    # sparse_config.apply_to_layer_types = ["full_attention"], attention_impl = "sparse_gqa": every global layer uses compressed sparse GQA.
    c = config(repo)
    assert c["sparse_config"]["apply_to_layer_types"] == ["full_attention"]
    names = {"sliding_attention": "swa", "full_attention": "sparse-gqa"}
    return [names[t] for t in c["layer_types"][: c["num_hidden_layers"]]]


def ernie55(repo: str) -> list[str]:
    # ERNIE 5.5: compress_ratios has one entry per layer. 128 = every 128 tokens compressed into 1 entry, all of which take part in the computation (same as DeepSeek V4's HCA).
    # The official model card and Ernie5_5DecoderLayer in vLLM-ERNIE confirm that -2 is MLA + DSA.
    c = config(repo)
    names = {128: "hca", -2: "dsa"}
    return [names[r] for r in c["compress_ratios"][: c["num_hidden_layers"]]]


MODELS = {
    "qwen3-0.6b": lambda: uniform("Qwen/Qwen3-0.6B-Base", "gqa"),
    "qwen3.8-27b": lambda: qwen_hybrid("Qwen/Qwen3.8-27B"),
    "qwen3.8-flash-next": lambda: qwen_flash_next("Qwen/Qwen3.8-Flash-Next"),
    # Qwen4 is the same as Qwen3.8-Flash-Next: the config's full_attention layers carry an indexer (indexer_budget), i.e. QSA
    "qwen4-35b-a3b": lambda: qwen_flash_next("Qwen/Qwen4-35B-A3B"),
    "deepseek-v3": lambda: uniform("deepseek-ai/DeepSeek-V3", "mla"),
    "deepseek-v3.2": lambda: uniform("deepseek-ai/DeepSeek-V3.2", "dsa"),
    "deepseek-v4-pro": lambda: deepseek_v4("deepseek-ai/DeepSeek-V4-Pro-0813"),
    "deepseek-v4.1-flash": lambda: deepseek_v41("deepseek-ai/DeepSeek-V4.1-Flash"),
    "kimi-k3.1-pro": lambda: kimi_k3("moonshotai/Kimi-K3.1-Pro"),
    # GLM's linear_attn_config.kda_layers is 0-based (Kimi's is 1-based); using layer_types here avoids the difference
    "glm-5.3-flash": lambda: layer_types("zai-org/GLM-5.3-Flash", {"linear_attention": "kda", "deepseek_sparse_attention": "dsa"}),
    "inkling-2-mini": lambda: inkling("thinkingmachines/Inkling-2-Mini"),
    "gpt-oss-120b": lambda: layer_types("openai/gpt-oss-120b", {"sliding_attention": "swa", "full_attention": "gqa"}),
    "gemma-4-31b": lambda: layer_types("google/gemma-4-31B", {"sliding_attention": "swa", "full_attention": "gqa"}),
    # Mistral Large 4: all 72 layer_types entries are indexed_attention (DSA on top of MLA; index_topk, index_head_dim)
    "mistral-large-4": lambda: layer_types("mistralai/Mistral-Large-4-1T-A52B", {"indexed_attention": "dsa"}),
    "nemotron-3-ultra": lambda: nemotron_h("nvidia/NVIDIA-Nemotron-3-Ultra-550B-A55B-BF16"),
    "minimax-m3.1-flash": lambda: minimax_m3("MiniMaxAI/MiniMax-M3.1-Flash"),
    "mimo-v2.6-pro": lambda: mimo_v2("XiaomiMiMo/MiMo-V2.6-Pro-RL"),
    # GLM-5.3's config has no layer_types; architectures is GlmMoeDsaForCausalLM and every layer has kv_lora_rank and index_topk, i.e. MLA + DSA in every layer
    "glm-5.3": lambda: uniform("zai-org/GLM-5.3", "dsa"),
    "step-5-preview": lambda: step5("stepfun-ai/Step-5-Preview"),
    # Hy4: all 78 layer_types entries are deepseek_sparse_attention
    "hy4": lambda: layer_types("tencent/Hy4", {"deepseek_sparse_attention": "dsa"}),
    "ernie-5.5-flash-preview": lambda: ernie55("baidu/ERNIE-5.5-Flash-Preview"),
    "amazon-ergo": lambda: ergo("Amazon-FMR/Ergo"),
}


def main() -> None:
    old = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}
    out = {}
    for mid, fn in MODELS.items():
        try:
            layers = fn()
        except FileNotFoundError as e:
            if mid in old:
                out[mid] = old[mid]
                print(f"{mid:22} no local config ({e.args[0]}); keeping existing {len(old[mid])} layers")
            else:
                print(f"{mid:22} no local config ({e.args[0]}); skipped")
            continue
        out[mid] = layers
        counts = {p: layers.count(p) for p in dict.fromkeys(layers)}
        print(f"{mid:22} {len(layers):3} layers  {counts}")
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print("wrote", OUT)


if __name__ == "__main__":
    main()
