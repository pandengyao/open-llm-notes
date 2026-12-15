import json
from pathlib import Path
from PIL import Image
from transformers import CLIPImageProcessor, Qwen2VLImageProcessor

for directory, cls in [('llava', CLIPImageProcessor),
                       ('vl', Qwen2VLImageProcessor)]:
    path = Path(directory) / 'preprocessor_config.json'
    proc = cls.from_dict(json.loads(path.read_text()))
    for width in (84, 168):
        x = Image.new('RGB', (width, 56), (80, 120, 210))
        out = proc(images=x, return_tensors='pt')
        shape = list(out['pixel_values'].shape)
        grid = out.get('image_grid_thw')
        print(directory, width, shape,
              grid[0].tolist() if grid is not None else '-')
