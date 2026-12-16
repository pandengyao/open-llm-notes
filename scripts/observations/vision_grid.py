"""Controlled image preprocessing only; do not instantiate a model or a chat processor."""
import json
from pathlib import Path
from PIL import Image
from transformers import Qwen2VLImageProcessor

for name in ['vl2', 'vl', 'vl3', 'qwen4']:
    root = Path(name)
    config = json.loads((root / 'config.json').read_text())['vision_config']
    params = json.loads((root / 'preprocessor_config.json').read_text())
    proc = Qwen2VLImageProcessor.from_dict(params)
    assert proc.merge_size == config['spatial_merge_size']
    for height in [224, 448]:
        image = Image.new('RGB', (448, height), (120, 70, 190))
        out = proc(images=image, return_tensors='pt')
        t, h, w = out['image_grid_thw'][0].tolist()
        assert t == 1 and (h, w) == (height // proc.patch_size, 448 // proc.patch_size)
        assert out['pixel_values'].shape == (t*h*w, 3*proc.temporal_patch_size*proc.patch_size**2)
        rows = t*h*w // proc.merge_size**2
        print(f'{name} {height}x448: {h}x{w} -> {rows}')
