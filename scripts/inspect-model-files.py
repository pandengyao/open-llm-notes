"""Check saved observations or reproduce them from pinned sources.

Default: stdlib only, offline. --upstream needs requests, Transformers (with
vision support), tokenizers, NumPy, Pillow, PyTorch and torchvision. Never call a model loader or
execute downloaded sources. Tensor data is excluded even from the range reads.
"""
import argparse
import ast
import hashlib
import json
import math
import os
import re
import shutil
import tempfile
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'public/observations'
MANIFEST = json.loads((BASE / 'sources.json').read_text())
SOURCES = MANIFEST['sources']
RECORDS = BASE / 'records.json'
SIZES = {'BF16': 2, 'F16': 2, 'I32': 4, 'F32': 4, 'F8_E4M3': 1}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def metadata_range(url, lo, hi):
    """Fail closed on non-range servers; read exactly the requested bytes."""
    import requests
    headers = {'Range': f'bytes={lo}-{hi}', 'Accept-Encoding': 'identity'}
    with requests.get(url, headers=headers, stream=True, timeout=45) as response:
        span = response.headers.get('Content-Range', '')
        if response.status_code != 206 or not span.startswith(f'bytes {lo}-{hi}/'):
            raise ValueError('Expected exact HTTP 206 range, refusing response body')
        data = response.raw.read(hi - lo + 1)
        if len(data) != hi - lo + 1:
            raise ValueError('Truncated metadata')
        return data


def header(repo, descriptor):
    name = descriptor['file']
    if not re.fullmatch(r'model(?:-\d+-of-\d+)?\.safetensors', name):
        raise ValueError(name)
    url = f"https://huggingface.co/{repo['repo']}/resolve/{repo['sha']}/{name}"
    n = int.from_bytes(metadata_range(url, 0, 7), 'little')
    if n != descriptor['length'] or not 2 < n <= 1_000_000:
        raise ValueError('Unexpected JSON extent')
    raw = metadata_range(url, 8, 7 + n)
    if digest(raw) != descriptor['sha256']:
        raise ValueError('Safetensors header changed')
    return json.loads(raw)


def fetch(root):
    import requests
    import concurrent.futures

    def one(job):
        key, name = job
        src = SOURCES[key]
        target = root / key / name
        target.parent.mkdir(parents=True, exist_ok=True)
        if name == '@header':
            target.write_text(json.dumps(header(src, src['header'])))
            return
        if name == '@members':
            url = f"https://huggingface.co/api/models/{src['repo']}/revision/{src['sha']}"
            r = requests.get(url, timeout=35)
            r.raise_for_status()
            members = [v['rfilename'] for v in r.json()['siblings']]
            assert src['members'] == (members if key == 'text' else [v for v in members if 'q4_k_m' in v])
            return
        if not (name.endswith(('.json', '.md', '.py', '.cpp')) or name in (
                'merges.txt', 'LICENSE', '.gitattributes', 'LICENSE-CODE', 'LICENSE-MODEL', 'csrc/flash_attn/src/flash_fwd_kernel.h')):
            raise ValueError(f'Not a source or manifest: {name}')
        base = (f"https://huggingface.co/{src['repo']}/resolve/{src['sha']}" if src['host'] == 'hf'
                else f"https://raw.githubusercontent.com/{src['repo']}/{src['sha']}")
        with requests.get(base + '/' + name, stream=True, timeout=60) as r:
            r.raise_for_status()
            data = r.raw.read(16_000_001, decode_content=True)
            if len(data) > 16_000_000 or digest(data) != src['files'][name]:
                raise ValueError(f'Unexpected source bytes: {key}/{name}')
            target.write_bytes(data)

    jobs = [(k, f) for k, s in SOURCES.items() for f in s['files']]
    jobs += [(k, '@'+item) for k, s in SOURCES.items() for item in ['header', 'members'] if item in s]
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(one, jobs))


def cli_flags(source, wanted):
    # Read argument declarations, not an engine's resolved runtime configuration.
    tree = ast.parse(source.read_text())
    names = {a.value: a.lineno for call in ast.walk(tree) if isinstance(call, ast.Call)
             and isinstance(call.func, ast.Attribute) and call.func.attr == 'add_argument'
             for a in call.args if isinstance(a, ast.Constant) and isinstance(a.value, str)}
    return {k: names[k] for k in wanted.split()}


def replay(root):
    os.environ['HF_HUB_OFFLINE'] = '1'
    import tokenizers
    import transformers
    import torch
    import numpy
    import torchvision
    import PIL
    from PIL import Image
    from transformers import AutoTokenizer, CLIPImageProcessor, Qwen2VLImageProcessor

    def read(k, f):
        return json.loads((root / k / f).read_text())

    tensors = {}
    for key, item in SOURCES.items():
        if 'header' not in item:
            continue
        h = read(key, '@header')
        if 'indexEntries' in item:
            index = read(key, 'model.safetensors.index.json')['weight_map']
            assert len(index) == item['indexEntries']
            assert all(index[name] == item['header']['file'] for name in item['header']['names'])
        tensors[key] = {name: h[name] for name in item['header']['names']}

    tokenizer = read('text', 'tokenizer.json')['model']
    vocab = read('text', 'vocab.json')
    merges = (root / 'text/merges.txt').read_text().splitlines()[1:]
    assert vocab == tokenizer['vocab'] and merges == [' '.join(p) for p in tokenizer['merges']]
    assert all(vocab[a+b] == rank+256 for rank, (a, b) in enumerate(tokenizer['merges']))
    enc = AutoTokenizer.from_pretrained(str(root / 'text'), local_files_only=True, trust_remote_code=False)
    messages = [{'role': 'user', 'content': '我喜欢吃苹果。'}]
    prompt = enc.apply_chat_template(messages, tokenize=False, add_generation_prompt=True, enable_thinking=False)
    ids = enc.encode(prompt, add_special_tokens=False)
    assert enc.decode(ids, skip_special_tokens=False) == prompt
    bpe = {pair: merges.index(pair)+1 for pair in ['e n', 'o k', 'ok en', 'T oken']}
    tokens = {'message': messages, 'prompt': prompt, 'ids': ids, 'pieces': enc.convert_ids_to_tokens(ids),
              'decoded': [enc.decode([i]) for i in ids], 'ranks': bpe, 'vocab': len(vocab), 'merges': len(merges),
              'example': enc.encode('我喜欢吃苹果。Tokenization is unbelievably useful.', add_special_tokens=False)}
    images = []
    clip = CLIPImageProcessor.from_dict(read('llava', 'preprocessor_config.json'))
    vl = Qwen2VLImageProcessor.from_dict(read('vl', 'preprocessor_config.json'))
    for width in [84, 168]:
        image = Image.new('RGB', (width, 56), (80, 120, 210))
        grid = vl(images=image, return_tensors='pt')
        images.append({'width': width, 'height': 56, 'clip': list(clip(images=image, return_tensors='pt')['pixel_values'].shape),
                       'qwen': list(grid['pixel_values'].shape), 'grid': grid['image_grid_thw'][0].tolist()})
    return {'versions': {m.__name__: str(m.__version__) for m in (transformers, tokenizers, torch, torchvision, numpy, PIL)},
            'tensors': tensors, 'tokenizer': tokens, 'images': images,
            'vllm': cli_flags(root/'vllm/vllm/engine/arg_utils.py', '--model --tensor-parallel-size --kv-cache-dtype --quantization --gpu-memory-utilization --max-num-batched-tokens'),
            'sglang': cli_flags(root/'sglang/python/sglang/srt/server_args.py', '--model-path --tp-size --kv-cache-dtype --quantization --mem-fraction-static --chunked-prefill-size')}


EXAMPLES = ROOT / 'scripts/observations'


def run_example(root, path):
    cwd = root
    if path.stem == 'single_file':
        # The isolation boundary is part of the experiment, not just an illustration.
        cwd = root / 'only-tokenizer'
        cwd.mkdir()
        shutil.copyfile(root / 'text/tokenizer.json', cwd / 'tokenizer.json')
        assert os.listdir(cwd) == ['tokenizer.json']
    out = subprocess.check_output([sys.executable, '-I', str(path)], text=True, cwd=cwd, timeout=70)
    return {'sha256': digest(path.read_bytes()), 'stdout': out.rstrip()}


def run_examples(root, data):
    # These are local first-party examples. Never add the download directory to sys.path.
    (root / '@records.json').write_text(json.dumps(data))
    return {path.stem: run_example(root, path) for path in sorted(EXAMPLES.glob('*.py'))}


def validate(rec):
    assert set(rec['examples']) == {p.stem for p in EXAMPLES.glob('*.py')}
    for slug, result in rec['examples'].items():
        assert digest((EXAMPLES / (slug+'.py')).read_bytes()) == result['sha256'] and result['stdout']
    for src in SOURCES.values():
        assert re.fullmatch(r'[a-zA-Z0-9_.-]+/[a-zA-Z0-9_.-]+', src['repo']) and re.fullmatch('[a-f0-9]{40}', src['sha'])
        assert src['license'] and src['date'] and src['host'] in ('hf', 'github')
        assert all(not Path(k).is_absolute() and '..' not in Path(k).parts for k in src['files'])
    for k, shot in MANIFEST['screenshots'].items():
        assert digest((BASE / (k+'.webp')).read_bytes()) == shot['sha256']
        assert not shot['file'] or shot['file'] in SOURCES[shot['model']]['files']
    local = json.loads((ROOT / 'src/data/snapshots.json').read_text())
    for key, src in local.items():
        assert all(src[f] == SOURCES[key][f] for f in ('sha', 'repo', 'license'))
        assert src['files'].items() <= SOURCES[key]['files'].items()
    for key in ('vl2', 'vl', 'vl3', 'qwen4'):
        row = SOURCES[key]
        assert row['release'] <= row['date']
        assert re.fullmatch(r'https://github.com/QwenLM/[\w.-]+/blob/[a-f0-9]{40}/README.md#L\d+', row['announcement'])
    assert rec['examples']['vision_grid']['stdout'].splitlines() == [
        f'{model} {height}x448: {height//patch}x{448//patch} -> {height*448//(2*patch)**2}'
        for model, patch in [('vl2', 14), ('vl', 14), ('vl3', 16), ('qwen4', 16)]
        for height in [224, 448]]
    assert rec['examples']['group_scale']['stdout'].splitlines() == [
        'group: -1.0954 -0.5477 0.5477 1.0954', 'group: 0.0000 0.0000 0.0000 0.0000',
        'v0.23.1 -0.7071 0.0000 1.4141 -0.7071', 'v1.20.0 -0.8728 -0.2182 1.0910 0.0000']
    for key, rows in rec['tensors'].items():
        assert set(rows) == set(SOURCES[key]['header']['names'])
        for t in rows.values():
            start, end = t['data_offsets']
            assert end-start == math.prod(t['shape']) * SIZES[t['dtype']]
    assert rec['tokenizer']['ids'][3:7] == [109366, 99405, 104167, 1773]
    output = {k: v['stdout'] for k, v in rec['examples'].items()}
    assert output['single_file'].splitlines() == ['我喜欢 109366', '吃 99405', '苹果 104167']
    prompt, sequence = output['chat_ids'].splitlines()
    assert ast.literal_eval(prompt) == rec['tokenizer']['prompt'].replace('苹果。', '苹果')
    assert json.loads(sequence) == rec['tokenizer']['ids'][:6] + rec['tokenizer']['ids'][7:]
    # Only the last call overrides sampling. The extra four IDs belong to
    # the non-thinking assistant prefix, not to newly generated model text.
    ordinary = json.loads(sequence)
    assert ordinary[-4:] == [151667, 271, 151668, 271]
    assert output['thinking'].splitlines() == [
        f'{len(ordinary)-4} 0.6 0.95 20', f'{len(ordinary)} 0.6 0.95 20', f'{len(ordinary)} 0.7 0.8 20']
    assert output['shards'].splitlines() == [
        '163', SOURCES['deep']['header']['file'], 'model-00160-of-000163.safetensors']
    embedding = 'model.embed_tokens.weight'
    shared = rec['tensors']['text-base'][embedding]
    extra = rec['tensors']['text']['lm_head.weight']
    assert extra == shared and extra['shape'] == [151936, 1024] and extra['dtype'] == 'BF16'
    assert SOURCES['text']['header']['length'] - SOURCES['text-base']['header']['length'] == 304
    expected = []
    for name in ('lm_head.weight', embedding):
        tensor = rec['tensors']['text'][name]
        expected.append(f"{name} {tensor['dtype']} {tensor['shape']} {tensor['data_offsets']}")
    assert output['storage'].splitlines() == expected
    assert ''.join(rec['tokenizer']['decoded']) == rec['tokenizer']['prompt']
    assert rec['tokenizer']['ranks'] == {'e n': 13, 'o k': 307, 'ok en': 1424, 'T oken': 3068}
    assert [i['grid'] for i in rec['images']] == [[1, 4, 6], [1, 4, 12]]
    assert all(i['clip'] == [1, 3, 336, 336] and i['qwen'] == [math.prod(i['grid']), 1176] for i in rec['images'])
    timeline = rec['examples']['timeline']['stdout'].splitlines()
    assert timeline == [f'{f * 160} [1, 128, 30000] {f} {(f + 1) // 4}' for f in [239, 241, 243]] + ['[3, 4, 4] [48, 1176]']
    assert rec['vllm']['--tensor-parallel-size'] == 644 and rec['sglang']['--tp-size'] == 1580


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--upstream', action='store_true', help='Fetch pinned text and header metadata; rerun local processors')
    parser.add_argument('--record', action='store_true', help='Save new results after validation (requires --upstream)')
    args = parser.parse_args()
    if args.record and not args.upstream:
        parser.error('--record requires --upstream')
    if args.upstream:
        with tempfile.TemporaryDirectory() as tmp:
            fetch(Path(tmp))
            data = replay(Path(tmp))
            data['examples'] = run_examples(Path(tmp), data)
        validate(data)
        if args.record:
            RECORDS.write_text(json.dumps(data, indent=2, ensure_ascii=False)+'\n')
        else:
            saved = json.loads(RECORDS.read_text())
            print('Runtime versions:', data['versions'])
            assert {k:v for k,v in data.items() if k != 'versions'} == {k:v for k,v in saved.items() if k != 'versions'}
    else:
        data = json.loads(RECORDS.read_text())
        validate(data)
    print(f"Verified {len(SOURCES)} pinned sources, {len(MANIFEST['screenshots'])} screenshots and "
          f"{sum(len(v) for v in data['tensors'].values())} tensor records " + ('with upstream replay.' if args.upstream else 'offline.'))
