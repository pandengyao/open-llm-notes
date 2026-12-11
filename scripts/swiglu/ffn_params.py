# Where SwiGLU's 2/3 comes from: a plain FFN has two matrices d×d_ff + d_ff×d; SwiGLU has three, d×d_ff (one each for W and V) plus d_ff×d.
# Set the parameter counts equal and solve for d_ff. Standard library only.
#
# All input numbers come from public configs:
# - Qwen3-0.6B-Base: hidden_size 1024, intermediate_size 3072 (config.json fields)
# - Llama 2: the paper gives d_ff = (2/3)·4d (Touvron et al. 2023, arXiv 2302.13971 §2.1)
# Usage: python3 -I ffn_params.py

D = 1024          # Qwen3-0.6B's hidden_size
FF = 3072         # Qwen3-0.6B's intermediate_size (it already uses SwiGLU)
tie = True


def relu_params(d, dff):
    return 2 * d * dff


def swiglu_params(d, dff):
    return 3 * d * dff


# likewise: under the same parameter budget, SwiGLU's intermediate width is 2/3 of ReLU's
dff_relu = FF
dff_equal_budget = 2 * dff_relu / 3
print(f'hidden d = {D}, ReLU FFN d_ff = {dff_relu}')
print(f'  params 2·d·d_ff                = {relu_params(D, dff_relu):,}')
print(f'SwiGLU d_ff at the same budget = {dff_equal_budget:.0f} (= 2/3 × {dff_relu})')
print(f'  params 3·d·d_ff                = {swiglu_params(D, int(dff_equal_budget)):,}')
print()
# Llama's convention: 4d for the ReLU version, (2/3)·4d = 8d/3 for SwiGLU
for d in (4096, 7168):
    print(f'Llama-style: d = {d}, ReLU 4d = {4*d}, SwiGLU (2/3)·4d = {8*d/3:.0f}')
print()
# working backward: what Qwen3-0.6B's 3072 corresponds to in a ReLU version
print(f'Qwen3-0.6B d_ff = {FF}; for a ReLU FFN with the same parameter count, d_ff = {1.5*FF:.0f}')
