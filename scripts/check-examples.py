"""Compile all article examples and replay the standalone arithmetic in isolation.

Run with --torch to include the optional CPU cross-entropy example as well.
This is a content lint and regression check for reviewed repository code, not a
sandbox. Never run build tools on unreviewed contributions with credentials.
"""
import argparse
import ast
import re
import subprocess
import sys
import tempfile
from pathlib import Path

TOPICS = Path(__file__).resolve().parents[1] / 'src/content/topics/zh'
FENCE = re.compile(r'^```([^\n]*)\n(.*?)^```[ \t]*$', re.MULTILINE | re.DOTALL)
IMPORTS = {
    'math': {'prod', 'exp', 'log', 'log1p', 'sqrt', 'isclose'},
    'statistics': {'mean', 'pstdev'},
    'collections': {'Counter'},
}
METHODS = {'get', 'items', 'index', 'append', 'extend', 'join'}
TORCH = {'float', 'log', 'stack', 'tensor', 'isclose', 'any', 'cross_entropy'}
BUILTINS = {'ValueError', 'IndexError', 'abs', 'float', 'sum', 'divmod', 'len', 'map', 'enumerate',
            'min', 'max', 'round', 'zip', 'set', 'list', 'sorted', 'range', 'reversed', 'any'}


def validate(code, path):
    tree = ast.parse(code, filename=str(path))
    compile(tree, str(path), 'exec')
    nodes = list(ast.walk(tree))
    assert any(isinstance(node, ast.Assert) for node in nodes), f'{path}: missing numerical check'
    names = {node.id for node in nodes if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Store)}
    names |= {n.arg for n in nodes if isinstance(n, ast.arg)}
    names |= {n.name for n in nodes if isinstance(n, ast.FunctionDef)}
    torch = any(isinstance(n, ast.Import) for n in nodes)
    for n in nodes:
        if isinstance(n, ast.Import):
            assert path.stem == 'sft' and all(x.name in ('torch', 'torch.nn.functional') for x in n.names)
            names.update(x.asname or x.name for x in n.names)
        if isinstance(n, ast.ImportFrom):
            assert not n.level and n.module in IMPORTS and all(x.name in IMPORTS[n.module] for x in n.names)
            names.update(x.asname or x.name for x in n.names)
    for n in nodes:
        if isinstance(n, ast.Name):
            assert n.id in names or n.id in BUILTINS, (path, n.id)
        if isinstance(n, ast.Attribute):
            assert n.attr in METHODS or (torch and n.attr in TORCH), (path, n.attr)
    return torch


def check_math(source, path):
    prose = re.sub(r'`[^`\n]+`', '', FENCE.sub('', source))
    display = False
    for i, text in enumerate(prose.splitlines(), 1):
        if text.strip() == '$$':
            display = not display
        else:
            count = len(re.findall(r'(?<!\\)\$', text))
            assert count % 2 == 0 and not (display and count), f'{path}:{i}: unpaired delimiter'
    assert not display, f'{path}: unterminated display equation'


def main(with_torch):
    paths = sorted(TOPICS.glob('*.mdx'))
    executed = compiled = 0
    with tempfile.TemporaryDirectory() as work:
        for path in paths:
            source = path.read_text()
            check_math(source, path)
            examples = FENCE.findall(source)
            assert len(examples) * 2 == len(re.findall(r'^```', source, flags=re.M)), path
            before = executed
            for lang, code in examples:
                assert lang == 'python', (path, lang)
                torch = validate(code, path)
                compiled += 1
                if torch and not with_torch:
                    continue
                flags = ['-I'] if torch else ['-I', '-S']
                result = subprocess.run([sys.executable, *flags, '-'], cwd=work, text=True,
                                        input=code, capture_output=True, timeout=60 if torch else 5)
                if result.returncode:
                    raise RuntimeError(f'{path}: {result.stderr}')
                executed += 1
            assert executed > before, f'{path}: expected a standalone Python calculation'
    print(f'Checked math in {len(paths)} articles; compiled {compiled} Python examples; executed {executed}.' +
          (' Optional PyTorch example compiled only; use --torch to run it.' if executed < compiled else ''))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--torch', action='store_true')
    main(parser.parse_args().torch)
