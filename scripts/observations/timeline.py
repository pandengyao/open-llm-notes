import json
from pathlib import Path
import numpy as np
from transformers import Qwen2VLVideoProcessor, WhisperFeatureExtractor

cfg = json.loads(Path('omni/preprocessor_config.json').read_text())
fe = WhisperFeatureExtractor.from_dict(cfg)
for n in (38240, 38560, 38880):
    time = np.arange(n, dtype=np.float32) / fe.sampling_rate
    wave = 0.2 * np.sin(2 * np.pi * 440 * time)
    audio = fe(wave, sampling_rate=fe.sampling_rate,
               padding='max_length', return_attention_mask=True,
               return_tensors='pt')
    f = int(audio['attention_mask'].sum())
    u = (f - 1) // 2 + 1
    slots = (u - 2) // 2 + 1
    print(n, list(audio['input_features'].shape), f, slots)
    assert f * cfg['hop_length'] == n

video = Qwen2VLVideoProcessor.from_dict(cfg)
frames = np.stack([np.full((56, 56, 3), i * 36, dtype=np.uint8)
                   for i in range(6)])
out = video(videos=[frames], do_sample_frames=False,
            cap_pixels_per_frame=False, return_tensors='pt')
grid = out['video_grid_thw'][0].tolist()
print(grid, list(out['pixel_values_videos'].shape))
assert grid == [3, 4, 4] and cfg['merge_size'] == 2
