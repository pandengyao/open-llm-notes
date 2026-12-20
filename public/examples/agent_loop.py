"""Offline teaching replay: real tests, scripted responses, no model or network.

Run with python3 -I agent_loop.py. Each run uses a fresh disposable directory.
"""
import json
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

PROMPT = "帮我修复一下这个测试"
OLD = "n // 5 + 1"
NEW = "(n + 4) // 5"
TESTS = """\
from runpy import run_path

pages = run_path("pages.py")["pages"]
failed = False
for n, want in [(10, 2), (11, 3)]:
    got = pages(n)
    failed |= got != want
    label = "PASS" if got == want else "FAIL"
    print(f"{label} pages({n}): got {got}, want {want}")
raise SystemExit(int(failed))
"""

# Each list is one scripted response, not a decision inferred from the test.
FIRST = ("test_1", "run_tests", {"suite": "pages"})
EDIT = ("edit_1", "replace_formula", {"old": OLD, "new": NEW})
AGAIN = ("test_2", "run_tests", {"suite": "pages"})
READ = ("read_1", "read_formula", {})
SCENARIOS = {
    "repair": [[FIRST], [EDIT], [AGAIN], "修正了整页多算一页的问题，两个用例均通过。"],
    "empty": [[FIRST], "此次对照到此为止。"],
    "pair": [[FIRST, READ], "此次对照到此为止。"],
    "reply_only": ["请问要运行哪个测试？"],
}


def prepare(root):
    (root / "pages.py").write_text(f"def pages(n):\n    return {OLD}\n")
    (root / "test_pages.py").write_text(TESTS)


def execute(root, name, args):
    """Only the three specified operations are allowed; never evaluate arguments."""
    path = root / "pages.py"
    source = path.read_text()
    if name == "run_tests" and args == FIRST[2]:
        result = subprocess.run(
            [sys.executable, "-I", "test_pages.py"], cwd=root,
            capture_output=True, text=True, timeout=10,
        )
        if result.returncode not in (0, 1) or result.stderr:
            raise RuntimeError("The toy test runner itself failed")
        line = source.splitlines()[1].strip()
        return result.returncode == 0, f"exit={result.returncode}\n{line}\n{result.stdout.rstrip()}"
    if name == "replace_formula" and args == EDIT[2] and OLD in source:
        path.write_text(source.replace(OLD, NEW))
        return True, "pages.py updated"
    if name == "read_formula" and args == {}:
        return True, source.splitlines()[1].strip()
    raise ValueError("Unexpected toy operation")


def replay(scenario):
    with TemporaryDirectory() as tmp:
        root = Path(tmp)
        prepare(root)
        outputs = []
        for number, response in enumerate(SCENARIOS[scenario], 1):
            print(f"  input {number}: {json.dumps(outputs, ensure_ascii=False)}")
            if isinstance(response, str):
                print("  scripted answer:", response)
                return
            for call_id, name, args in response:
                ok, text = execute(root, name, args)
                print(f"  {call_id} {name} success={ok}\n{text}")
                # Return an empty content list in the control, not a missing reply.
                outputs.append({"call_id": call_id, "output": [] if scenario == "empty" else text})


if __name__ == "__main__":
    for case in SCENARIOS:
        print(f"\n{case} / scripted responses · previous tool outputs only")
        replay(case)
