"""Compare two group baselines with one unavailable score; no trainer run."""
import torch

rewards = torch.tensor([0, 1, 3, 4, 4, 4, 4, 4], dtype=torch.float64)
groups = rewards.view(-1, 4)
centered = groups - groups.mean(dim=1, keepdim=True)
scale = groups.std(dim=1, keepdim=True)
assert torch.allclose(scale**2, (centered**2).sum(dim=1, keepdim=True) / 3)
advantages = centered / (scale + 1e-4)
assert torch.isfinite(advantages).all() and not advantages[1].any()
for row in advantages.tolist():
    print('group:', *(f'{x:.4f}' for x in row))

# One reward function. At the aggregation boundary, None is represented by NaN.
scores = torch.tensor([[0.], [1.], [3.], [torch.nan]], dtype=torch.float64)
valid = ~scores.isnan().all(dim=1)
total = scores.nansum(dim=1)
for label, mask in [('v0.23.1', torch.ones_like(valid)), ('v1.20.0', valid)]:
    sample = total[mask]
    assert sample.numel() > 1  # only this finite, non-degenerate case
    a = torch.zeros_like(total)
    a[mask] = (sample - sample.mean()) / (sample.std() + 1e-4)
    print(label, *(f'{x:.4f}' for x in a.tolist()))
assert a[0] < a[1] < 0 < a[2] and a[3] == 0
