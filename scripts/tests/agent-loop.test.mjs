import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const read = name => readFileSync(new URL(`../../public/examples/agent_loop.${name}`, import.meta.url), 'utf8');
const record = JSON.parse(read('json'));
const { repair, empty, pair, reply_only: reply } = record;

function replay(script) {
  const cwd = mkdtempSync(join(tmpdir(), 'loop-test-'));
  try {
    writeFileSync(join(cwd, 'agent_loop.py'), script);
    const text = execFileSync('python3', ['-I', 'agent_loop.py'], { cwd, encoding: 'utf8', timeout: 30000 });
    assert.deepEqual(readdirSync(cwd), ['agent_loop.py']);
    return text.split('\n\n').map(s => s.trim()).filter(Boolean);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

test('isolated Python replay reproduces the observed additions to all four request sequences', () => {
  assert.equal(record.provider, 'scripted');
  assert.match(record.revision, /^[a-f0-9]{40}$/);
  const cases = replay(read('py'));
  assert.equal(cases.length, 4);
  for (const section of cases) {
    const trace = record[section.split(' ')[0]];
    assert.equal(trace.turns, 1);
    assert.equal(trace.status, 'completed');
    assert.ok(section.endsWith(trace.answer));
    const inputs = Array.from(section.matchAll(/^  input \d+: (.*)$/gm),
      m => Object.fromEntries(JSON.parse(m[1]).map(x => [x.call_id, x.output])));
    assert.deepEqual(inputs, trace.inputs);
    for (const [id, tool] of Object.entries(trace.tools)) {
      assert.ok(section.includes(`${id} ${tool.name} success=${tool.success ? 'True' : 'False'}\n${tool.local}`));
      assert.equal(trace.events[id], tool.success ? 'completed' : 'failed');
    }
  }
});

test('failure, edit, retest and answer are distinct; the same ID joins the request and output', () => {
  assert.deepEqual(repair.inputs.map(x => Object.keys(x)),
    [[], ['test_1'], ['test_1', 'edit_1'], ['test_1', 'edit_1', 'test_2']]);
  assert.deepEqual(repair.second_request_excerpt, [
    { type: 'function_call', name: 'run_tests', call_id: 'test_1', arguments: '{"suite":"pages"}' },
    { type: 'function_call_output', call_id: 'test_1', output: repair.inputs[1].test_1 },
  ]);
  assert.match(repair.inputs[1].test_1, /^exit=1\n.*\nFAIL pages\(10\): got 3, want 2\nPASS pages\(11\)/);
  assert.match(repair.inputs[3].test_2, /^exit=0\n.*\nPASS pages\(10\): got 2, want 2\nPASS pages\(11\)/);
  assert.equal(repair.inputs[2].edit_1, 'pages.py updated');
});

test('empty output is still paired, two calls can share one follow-up, and completion needs no test', () => {
  assert.deepEqual(empty.tools.test_1, repair.tools.test_1);
  assert.equal(empty.events.test_1, 'failed');
  assert.deepEqual(empty.inputs, [{}, { test_1: [] }]);
  assert.deepEqual(pair.inputs, [{}, { test_1: repair.inputs[1].test_1, read_1: 'return n // 5 + 1' }]);
  assert.deepEqual(reply.inputs, [{}]);
  assert.deepEqual(reply.tools, {});
});

test('the proposed counterexample fixes the exact multiple but breaks the partial page', () => {
  const [bad] = replay(read('py').replace('NEW = "(n + 4) // 5"', 'NEW = "n // 5"'));
  assert.match(bad, /test_2 run_tests success=False\nexit=1\nreturn n \/\/ 5\nPASS pages\(10\).*\nFAIL pages\(11\): got 2, want 3/);
  assert.ok(bad.endsWith(repair.answer), 'The prewritten response does not adapt to the failure');
});
