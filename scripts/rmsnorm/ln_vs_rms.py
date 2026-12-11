# The difference between LayerNorm and RMSNorm comes down to one step: whether the mean is subtracted.
#   LayerNorm(x) = (x − mean(x)) / std(x) · γ
#   RMSNorm(x)   = x / rms(x) · γ ,  rms(x) = sqrt(mean(x_i²))
# Source: RMSNorm paper (Zhang & Sennrich 2019, arXiv:1910.07467) §3 Eqs. (2)(4), §4.1 Table 1, end of §4
#   -- "when the mean of all inputs is 0, RMSNorm is exactly equal to LayerNorm"; in Table 1 RMSNorm has only re-scaling invariance,
#   while LayerNorm also has re-centering invariance.
# Usage: python3 -I ln_vs_rms.py
import numpy as np

d = 16
u = np.array([-1.6, -0.9, -0.4, -0.1, 0.2, 0.5, 0.8, 1.1,
              -1.2, 0.35, 0.95, -0.55, 1.35, -0.2, 0.05, 0.7])   # fixed pattern, mean 0, std 1
u = (u - u.mean()) / u.std()
print(f'fixed pattern u: mean {u.mean():+.3f}, std {u.std():.3f}, norm {np.linalg.norm(u):.3f}')

def ln(x, g=1.0):
    return (x - x.mean()) / x.std() * g

def rms(x, g=1.0):
    return x / np.sqrt(np.mean(x * x)) * g

print('\n== 1. A uniform offset μ added to every dimension: x = μ·1 + u')
print('   μ     LayerNorm out mean    RMSNorm out mean    RMSNorm out std')
for mu in [0, 0.5, 1, 2, 4, 8]:
    x = mu + u
    print(f'  {mu:3.1f}         {ln(x).mean():+.3f}               {rms(x).mean():+.3f}            {rms(x).std():.3f}')
print('  LayerNorm\'s output is completely independent of μ (the mean is subtracted); as μ grows, RMSNorm\'s output is pushed toward positive values and its variation is squashed.')
print('  at μ=0 the two outputs are identical element-wise:', np.allclose(ln(u), rms(u)))

print('\n== 2. One outlier component: x = u, but dimension 0 multiplied by k')
print('   k     LayerNorm std of other 15 dims    RMSNorm std of other 15 dims')
for k in [1, 2, 4, 8, 16, 64]:
    x = u.copy(); x[0] *= k
    print(f'  {k:4d}          {ln(x)[1:].std():.3f}                        {rms(x)[1:].std():.3f}')
print('  in both normalizations the outlier eats up most of the scale; the difference lies not in the outlier but in whether the mean is subtracted.')

print('\n== 3. Angles for a set of vectors: how much the directions from LayerNorm and RMSNorm differ')
rng = np.random.default_rng(3)
bad = 0
for _ in range(5):
    x = rng.normal(size=8) + rng.choice([0, 3])    # about half get an offset
    c = float(ln(x) @ rms(x) / (np.linalg.norm(ln(x)) * np.linalg.norm(rms(x))))
    print(f'  mean {x.mean():+.2f}: cosine between the two output directions {c:+.4f}')
    bad += c < 0.99
print('  the larger the mean, the more the two directions differ; with mean 0 they are identical.')

print('\n== 4. Experiments from the RMSNorm paper (Tables 2 and 3, RNNSearch translation, newstest2014 BLEU)')
print('   TensorFlow: Baseline 21.8, LayerNorm 22.3, RMSNorm 22.5')
print('   PyTorch:    Baseline 22.7, LayerNorm 23.2, RMSNorm 22.9')
print('   Speed: the abstract reports a 7%-64% reduction in running time; for RNNSearch in Table 3 it is 11.0%-34.0%.')
