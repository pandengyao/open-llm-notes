"""Verify the reading examples offline; --upstream also compares pinned HF JSON bytes.

The allowlist is exhaustive. No repository cloning, code execution, weight payloads,
model loaders or recursive downloads. This is separate from the popularity list.
"""
import argparse
import hashlib
import json
import re
import subprocess
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'public' / 'snapshots'
COMMON = {'config.json', 'generation_config.json', 'tokenizer_config.json'}
MULTIMODAL = {'chat_template.json', 'preprocessor_config.json'}


ALLOWED = {
    'text': COMMON,
    'vl2': {'config.json', 'preprocessor_config.json'},
    'vl': COMMON | MULTIMODAL | {'model.safetensors.index.json'},
    'vl3': {'config.json', 'preprocessor_config.json'},
    'qwen4': {'config.json', 'preprocessor_config.json', 'processor_config.json'},
    'omni': COMMON | MULTIMODAL | {'added_tokens.json', 'special_tokens_map.json'},
    'sidecar': {'quantize_config.json'},
    'awq': {'config.json'}, 'gptq': {'config.json'}, 'bnb': {'config.json'},
}


def check(upstream):
    records = json.loads((ROOT / 'src/data/snapshots.json').read_text())
    assert set(records) == set(ALLOWED) == {p.name for p in SOURCE.iterdir() if p.is_dir()}
    count = 0
    for mode, row in records.items():
        repo, sha = row['repo'], row['sha']
        assert re.fullmatch(r'(?:Qwen|TheBloke|unsloth)/[A-Za-z0-9.-]+', repo)
        assert re.fullmatch('[0-9a-f]{40}', sha)
        assert datetime.fromisoformat(row['fetched']).tzinfo and row['license']
        files = ALLOWED[mode]
        assert set(row['files']) == files == {p.name for p in (SOURCE / mode).iterdir()}
        data = {}
        for name in sorted(files):
            body = (SOURCE / mode / name).read_bytes()
            assert hashlib.sha256(body).hexdigest() == row['files'][name], (mode, name)
            data[name] = json.loads(body)
            if upstream:
                url = f'https://huggingface.co/{repo}/resolve/{sha}/{name}'
                other = subprocess.check_output(['curl', '-fsSL', '--retry', '2', '--max-time', '45',
                                                 '--max-filesize', '524288', url])
                assert body == other, url
            count += 1
        if mode == 'sidecar':
            q = data['quantize_config.json']
            assert (q['bits'], q['group_size'], q['desc_act']) == (4, 128, True)
            continue
        if mode in ('awq', 'gptq', 'bnb'):
            q = data['config.json']['quantization_config']
            if mode == 'bnb':
                assert q['load_in_4bit'] and q['bnb_4bit_quant_type'] == 'nf4'
                assert (q['bnb_4bit_compute_dtype'], q['bnb_4bit_quant_storage']) == ('bfloat16', 'uint8')
            else:
                assert (q['bits'], q['group_size'], q['quant_method']) == (4, 128, mode)
                assert q['zero_point'] and q['version'] == 'gemm' if mode == 'awq' else q['sym'] and not q['desc_act']
            continue
        c = data['config.json']
        if mode in ('vl2', 'vl3', 'qwen4'):
            p, v = data['preprocessor_config.json'], c['vision_config']
            assert v['patch_size'] == p['patch_size'] == (14 if mode == 'vl2' else 16)
            assert v['spatial_merge_size'] == p['merge_size'] == 2
            assert v['temporal_patch_size'] == p['temporal_patch_size'] == 2
            if mode == 'vl2':
                assert v['embed_dim'] == 1280 and v['hidden_size'] == c['hidden_size'] == 3584
            else:
                assert v['out_hidden_size'] == c['text_config']['hidden_size']
                assert v['deepstack_visual_indexes'] == ([8, 16, 24] if mode == 'vl3' else [])
            if mode == 'qwen4':
                assert data['processor_config.json']['processor_class'] == p['processor_class'] == 'Qwen4VLProcessor'
                assert c['text_config']['layer_types'] == (['linear_attention'] * 3 + ['full_attention']) * 10
            continue
        t = data['tokenizer_config.json']
        assert t['eos_token'] == '<|im_end|>' and t['chat_template']
        if mode == 'text':
            assert (c['hidden_size'], c['num_attention_heads'], c['num_key_value_heads'],
                    c['head_dim'], c['num_hidden_layers']) == (1024, 16, 8, 128, 28)
            assert data['generation_config.json']['eos_token_id'] == [151645, 151643]
            continue
        p = data['preprocessor_config.json']
        v = c.get('thinker_config', c)['vision_config']
        assert v['patch_size'] == p['patch_size'] == 14
        assert v['spatial_merge_size'] == p['merge_size'] == 2
        assert v['temporal_patch_size'] == p['temporal_patch_size'] == 2
        assert t['chat_template'] == data['chat_template.json']['chat_template']
        if mode == 'vl':
            assert '<|image_pad|>' in t['chat_template'] and c['image_token_id'] == 151655
            assert v['hidden_size'] == 1280 and c['hidden_size'] == v['out_hidden_size'] == 3584
            assert c['rope_scaling']['mrope_section'] == [16, 24, 24]
        else:
            special = data['special_tokens_map.json']
            assert data['added_tokens.json'][special['audio_token']] == 151646
            assert '<tool_call>' not in special['additional_special_tokens']
            a = c['thinker_config']
            assert '<|AUDIO|>' in t['chat_template'] and a['audio_token_index'] == 151646
            assert (p['sampling_rate'], p['hop_length'], p['feature_size']) == (16000, 160, 128)
            assert a['audio_config']['output_dim'] == a['text_config']['hidden_size'] == 3584
            assert (a['seconds_per_chunk'], a['position_id_per_seconds']) == (2, 25)
            assert c['talker_config']['hidden_size'] == 896
    print(f'Verified {count} pinned JSON files across {len(records)} checkpoints' +
          (' against Hugging Face.' if upstream else ' offline.'))


def check_catalog():
    """Optional live check of the three comparable dimensions in the built model index."""
    catalog = json.loads((ROOT / 'dist/knowledge.json').read_text())['models']
    indexed = json.loads((ROOT / 'src/data/model-config-evidence.json').read_text())
    assert {m['id'] for m in catalog} == set(indexed) and len(catalog) == len(indexed)
    for m in catalog:
        revision = indexed[m['id']]['revision']
        assert re.fullmatch(r'[a-f0-9]{40}', revision)
        url = m['config'].replace('/blob/', '/resolve/')
        assert re.fullmatch(r'https://huggingface\.co/[\w.-]+/[\w.-]+/resolve/' + revision + '/config.json', url), url
        data = json.loads(subprocess.check_output(['curl', '-fsSL', '--retry', '2', '--max-time', '45',
                                                  '--max-filesize', '524288', url]))
        text = data.get('text_config', data)
        if m['id'] == 'nemotron-3-ultra':
            # Its MoE-only blocks are not context-processing layers on the model strip.
            kinds = text['layers_block_type']
            assert set(kinds) == {'moe', 'mamba', 'attention'}
            layers = len(kinds) - kinds.count('moe')
        else:
            layers = text['num_hidden_layers']
        observed = (layers, text['hidden_size'], text['num_attention_heads'])
        expected = (m['contextLayers'], m['hiddenSize'], m['attentionHeads'])
        assert observed == expected, (m['id'], observed, expected)
        print(f"{m['id']} {revision[:8]}: {observed}", flush=True)
    print(f'Checked context layers, hidden size and attention heads for {len(catalog)} pinned profiles.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--upstream', action='store_true')
    parser.add_argument('--catalog', action='store_true', help='Also check pinned profile dimensions online after a build')
    args = parser.parse_args()
    check(args.upstream)
    if args.catalog:
        check_catalog()
