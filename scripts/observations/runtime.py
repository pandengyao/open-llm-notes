import ast
from pathlib import Path

files = ['vllm/vllm/engine/arg_utils.py',
         'sglang/python/sglang/srt/server_args.py']
flags = {'--tensor-parallel-size', '--tp-size', '--kv-cache-dtype',
         '--gpu-memory-utilization', '--mem-fraction-static'}
for path in files:
    tree = ast.parse(Path(path).read_text())
    args = {arg.value: arg.lineno for node in ast.walk(tree)
            if isinstance(node, ast.Call)
            and getattr(node.func, 'attr', '') == 'add_argument'
            for arg in node.args if isinstance(arg, ast.Constant)
            and arg.value in flags}
    print(Path(path).name)
    for flag, n in sorted(args.items()):
        print(n, flag)
