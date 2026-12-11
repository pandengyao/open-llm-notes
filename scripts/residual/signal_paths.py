# Residual connections turn "one path" into "many paths". What is counted here is the number of propagation paths, not gradient magnitude.
# Based on the ResNet paper (He et al. 2016, arXiv:1512.03385):
#   §3.2 Eq. (1)  y = F(x) + x; §4.1 explicitly reports that plain networks with BN have nonzero forward variance and normal backward gradient norms, yet still degrade.
# So the code below only counts path structure, not "how large each layer's gradient is" -- that is exactly the claim review comment #24 asked to remove.
# Usage: python3 -I signal_paths.py

print('== 1. How many paths a signal can take from layer 1 to layer L')
print('   L    no residual    residual (every sublayer can be bypassed)')
for L in [1, 2, 4, 8, 16, 32, 64, 96]:
    print(f'  {L:3d}       1         {2**(L-1):,}')

print('\n== 2. With only the identity bypass (every sublayer output multiplied by 0), how much signal remains')
print('   with every sublayer contribution set to 0, only the bypass remains: x_L = x_0, with no decay or distortion at all')
print('   this is exactly what residuals guarantee: a path that passes through no sublayer at all.')

print('\n== 3. Number of sublayers on the "straightest" path (never detouring into a sublayer)')
for L in [1, 8, 32, 96]:
    print(f'   {L:3d} layers: the straightest path passes through 0 sublayers; the path with the most detours passes through {L}')

print('\n== 4. Backward: as the gradient flows back along the trunk, at most how many sublayer Jacobians it passes through')
print('   x_L = x_0 + Σ_l F_l(...); differentiating with respect to x_0 gives I + Σ(Jacobian product of each path)')
print('   the constant term I comes from the straightest path, which passes through no sublayer, so it does not shrink with depth.')
print('   note this only shows that "there is one non-decaying path", not that every layer receives an equally large total gradient:')
print('   the total gradient is I plus the sum over all detour paths, and the detour terms can reinforce or cancel each other.')

print('\n== 5. ResNet ImageNet measurements (Table 2, 10-crop top-1 error %)')
rows = [('plain-18', 27.94), ('plain-34', 28.54), ('ResNet-18', 27.88), ('ResNet-34', 25.03)]
for n, e in rows:
    print(f'  {n:10s} {e:5.2f}')
print('  at 18 layers plain and ResNet are almost identical; at 34 layers plain gets worse instead (degradation), while ResNet improves by 3.5 points.')
print('  in the words of paper §4.1, this optimization difficulty is "unlikely to be caused by vanishing gradients" -- with BN the forward signal variance is nonzero')
print('  and backward gradient norms are normal, so "vanishing gradients" alone is not the explanation.')
