"""Opt-in integration check. Requires the official codex-cli 0.165.0 on PATH.

The model provider is a loopback SSE fixture. Never save the request body,
headers, generated identifiers, environment messages or a real conversation.
"""
import json
import queue
import runpy
import shutil
import subprocess
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
toy = runpy.run_path(str(ROOT / "public/examples/agent_loop.py"))
VERSION = "0.165.0"
REVISION = "360319d8dee62d87e2d59fc0c21805d79519cfed"


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def schema(name, description, *keys):
    args = {k: {"type": "string"} for k in keys}
    return dict(type="function", name=name, description=description, inputSchema=dict(
        type="object", properties=args, required=list(keys), additionalProperties=False))


TOOLS = [
    schema("run_tests", "Run the pagination tests and report the formula.", "suite"),
    schema("replace_formula", "Apply the single allowed pagination correction.", "old", "new"),
    schema("read_formula", "Read the pagination formula."),
]


def scripted_items(reply):
    if isinstance(reply, str):
        return [dict(type="message", role="assistant", id="final",
                     content=[dict(type="output_text", text=reply)])]
    return [dict(type="function_call", call_id=cid, name=name, arguments=compact(args))
            for cid, name, args in reply]


def provider(case, script, requests, first_pair):
    class Fixture(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_POST(self):
            i = len(requests)
            if self.path != "/v1/responses" or i >= len(script):
                return self.send_error(400)
            body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            assert compact(body["input"]).count(toy["PROMPT"]) == 1
            # Only project the three teaching tools and the matching external events.
            names = {t["name"] for t in TOOLS}
            tools = [t for t in body["tools"] if t.get("name") in names]
            calls = [x for x in body["input"] if x["type"] == "function_call"]
            outputs = [x for x in body["input"] if x["type"] == "function_call_output"]
            expected = [c for reply in script[:i] for c in scripted_items(reply)]
            assert [x["call_id"] for x in calls] == [c["call_id"] for c in expected]
            assert all(all(x[k] == v for k, v in c.items()) for x, c in zip(calls, expected))
            assert [x["call_id"] for x in outputs] == [c["call_id"] for c in expected]
            assert all("success" not in x for x in outputs)
            if case == "empty" and i == 1:
                assert "FAIL pages(10)" not in compact(body["input"])
            if case == "repair" and i == 1:
                first_pair.extend([{k: calls[0][k] for k in ("type", "name", "call_id", "arguments")},
                                   {k: outputs[0][k] for k in ("type", "call_id", "output")}])
            if i == 0:
                registered = {t["name"]: t["parameters"] for t in tools}
                assert registered == {t["name"]: t["inputSchema"] for t in TOOLS}
            requests.append({x["call_id"]: x["output"] for x in outputs})
            response = {"id": f"resp_{i+1}"}
            events = [{"type": "response.created", "response": response}]
            events.extend({"type": "response.output_item.done", "item": x}
                          for x in scripted_items(script[i]))
            events.append({"type": "response.completed", "response": response})
            data = "".join(f"event: {e['type']}\ndata: {compact(e)}\n\n" for e in events).encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

    return Fixture


def run_client(proc, cwd, case, script):
    inbox = queue.Queue()

    def receive():
        for line in proc.stdout:
            inbox.put(json.loads(line))
        inbox.put(None)

    threading.Thread(target=receive, daemon=True).start()

    def send(**message):
        proc.stdin.write(compact(message) + "\n")
        proc.stdin.flush()

    def next_message():
        event = inbox.get(timeout=30)
        if event is None or "error" in event or event.get("method") == "error":
            raise RuntimeError("The isolated app-server did not complete the replay")
        return event

    def rpc(i, method, **params):
        send(method=method, params=params, id=i)
        while True:
            event = next_message()
            if event.get("id") == i and "result" in event:
                return event["result"]
            if "id" in event:
                raise ValueError("Unexpected server request during setup")

    rpc(501, "initialize", clientInfo=dict(name="loop_notes", version="1.0.0"),
        capabilities=dict(experimentalApi=True))
    send(method="initialized")
    thread = rpc(502, "thread/start", cwd=str(cwd), modelProvider="fixture",
                 model="mock-model", ephemeral=True, dynamicTools=TOOLS)
    assert thread["modelProvider"] == "fixture"
    send(id=503, method="turn/start", params=dict(threadId=thread["thread"]["id"],
         input=[dict(type="text", text=toy["PROMPT"])]))
    allowed = {cid: (name, args) for group in script[:-1] for cid, name, args in group}
    executed = {}
    completed = {}
    turns = 0
    answer = None
    while True:
        event = next_message()
        method = event.get("method")
        params = event.get("params", {})
        if method == "turn/started":
            turns += 1
        elif method == "item/tool/call":
            cid, name, args = params["callId"], params["tool"], params["arguments"]
            if cid in executed or allowed.get(cid) != (name, args):
                raise ValueError("Unexpected tool request")
            ok, text = toy["execute"](cwd, name, args)
            executed[cid] = dict(name=name, arguments=args, success=ok, local=text)
            content = [] if case == "empty" else [dict(type="inputText", text=text)]
            send(id=event["id"], result=dict(contentItems=content, success=ok))
        elif method == "item/completed":
            item = params["item"]
            if item["type"] == "dynamicToolCall":
                completed[item["id"]] = item["status"]
            elif item["type"] == "agentMessage":
                answer = item["text"]
        elif method == "turn/completed":
            status = params["turn"]["status"]
            assert turns == 1 and status == "completed" and answer == script[-1]
            assert completed.keys() == executed.keys() == allowed.keys()
            return dict(turns=turns, tools=dict(sorted(executed.items())),
                        events=dict(sorted(completed.items())), answer=answer, status=status)
        elif method and "id" in event:
            raise ValueError("No other client tools or approvals are supported")


def measure(case, script):
    requests = []
    first_pair = []
    handler = provider(case, script, requests, first_pair)
    with tempfile.TemporaryDirectory() as tmp, HTTPServer(("127.0.0.1", 0), handler) as server:
        root = Path(tmp).resolve()
        home, cwd = root / "home", root / "toy"
        home.mkdir()
        cwd.mkdir()
        toy["prepare"](cwd)
        (home / "config.toml").write_text(f"""
model = "mock-model"
model_provider = "fixture"
sandbox_mode = "read-only"
approval_policy = "never"
cli_auth_credentials_store = "file"
check_for_update_on_startup = false
[analytics]
enabled = false
[feedback]
enabled = false
[model_providers.fixture]
name = "Loopback teaching fixture"
base_url = "http://127.0.0.1:{server.server_port}/v1"
wire_api = "responses"
request_max_retries = 0
stream_max_retries = 0
requires_openai_auth = false
""")
        binary = shutil.which("codex")
        if not binary:
            raise RuntimeError("Install the pinned Codex CLI for this optional check")
        env = dict(HOME=str(home), CODEX_HOME=str(home), TMPDIR=str(root), LANG="en_US.UTF-8",
                   PATH=f"{Path(binary).parent}:/bin:/usr/bin", NO_PROXY="127.0.0.1")
        version = subprocess.check_output([binary, "--version"], text=True, env=env, cwd=cwd)
        if version.strip() != f"codex-cli {VERSION}":
            raise ValueError(f"This probe requires codex-cli {VERSION}")
        proc = subprocess.Popen([binary, "app-server", "--listen", "stdio://"], env=env, cwd=cwd,
                                stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                stderr=subprocess.DEVNULL, encoding="utf-8")
        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            trace = run_client(proc, cwd, case, script)
        finally:
            proc.terminate()
            proc.wait(timeout=10)
            server.shutdown()
            worker.join()
        assert len(requests) == len(script)
        for history in requests:
            for cid, value in history.items():
                assert value == ([] if case == "empty" else trace["tools"][cid]["local"])
        if first_pair:
            trace["second_request_excerpt"] = first_pair
        return dict(inputs=requests, **trace)


if __name__ == "__main__":
    traces = {case: measure(case, script) for case, script in toy["SCENARIOS"].items()}
    print(json.dumps(dict(version=VERSION, revision=REVISION, provider="scripted",
                          **traces), indent=2, ensure_ascii=False))
