"""Recompute the parameter counts of the DeepSeek-V3.2 / GLM-5.3 language backbone.

Usage: python3 scripts/moe/dsa_params.py <official config.json> <official model.safetensors.index.json>
Counts the backbone's matrix shapes, RMSNorm/LayerNorm, and vocabulary; MTP, quantization scales, and routing-correction buffers are counted separately.
The per-token basis includes the output head, all routing scores, and the selected experts; the input embedding is only a lookup.
"""

import argparse
import json
import re
from pathlib import Path


def estimate(config, weight_map):
    h = config['hidden_size']
    layers = config['num_hidden_layers']
    dense_layers = config['first_k_dense_replace']
    moe_layers = layers - dense_layers
    dense_width = config['intermediate_size']
    expert_width = config['moe_intermediate_size']
    all_experts = config['n_routed_experts']
    selected_experts = config['num_experts_per_tok']
    shared = config['n_shared_experts']
    heads = config['num_attention_heads']
    q_rank = config['q_lora_rank']
    kv_rank = config['kv_lora_rank']
    qk, rope, v = (config[k] for k in ('qk_nope_head_dim', 'qk_rope_head_dim', 'v_head_dim'))
    index_dim, index_heads = (config[k] for k in ('index_head_dim', 'index_n_heads'))

    indexer_layers = {
        int(match[1])
        for key in weight_map
        if (match := re.fullmatch(r'model\.layers\.(\d+)\.self_attn\.indexer\.wk\.weight', key))
        if int(match[1]) < layers
    }
    assert len(indexer_layers) == config.get('indexer_types', ['full'] * layers).count('full')
    assert 'lm_head.weight' in weight_map and 'model.embed_tokens.weight' in weight_map
    assert not config['attention_bias'] and not config['tie_word_embeddings']
    assert config.get('moe_layer_freq', 1) == 1

    attention = h * q_rank + q_rank * heads * (qk + rope) + h * (kv_rank + rope)
    attention += kv_rank * heads * (qk + v) + heads * v * h + q_rank + kv_rank
    indexer = q_rank * index_heads * index_dim + h * (index_dim + index_heads) + 2 * index_dim
    dense = dense_layers * 3 * h * dense_width
    router = moe_layers * h * all_experts
    norm = (2 * layers + 1) * h
    vocab_projection = config['vocab_size'] * h
    always = layers * attention + len(indexer_layers) * indexer + dense + router + norm + vocab_projection
    per_expert = 3 * h * expert_width
    total = always + vocab_projection + moe_layers * (all_experts + shared) * per_expert
    active = always + moe_layers * (selected_experts + shared) * per_expert
    return {'indexer_layers': len(indexer_layers), 'backbone_parameters': total, 'active_backbone_parameters_per_token': active}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('config', type=Path)
    parser.add_argument('index', type=Path)
    arguments = parser.parse_args()
    model_config = json.loads(arguments.config.read_text())
    checkpoint = json.loads(arguments.index.read_text())
    print(json.dumps(estimate(model_config, checkpoint['weight_map']), indent=2))
