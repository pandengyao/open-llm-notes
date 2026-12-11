// Motion acceptance: open a page in headless Chrome, wait 2.5 s, run a measurement script (which returns a Promise), and print the result.
// Usage (run npm run dev or npx astro preview first):
//   node scripts/perf/run.mjs http://localhost:4321/open-llm-notes/kv-cache/ scripts/perf/toggle2.js
//   REDUCE=1 node scripts/perf/run.mjs ...   # emulate "reduce motion"
// Uses only Node's built-in WebSocket and fetch; no dependencies to install. The Chrome path is for macOS; change CH on other systems
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
const [url, file, w = '1440', h = '900'] = process.argv.slice(2);
const CH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const port = 9300 + Math.floor(Math.random() * 500);
const proc = spawn(CH, ['--headless=new', `--remote-debugging-port=${port}`, `--window-size=${w},${h}`, '--user-data-dir=' + (process.env.TMPDIR || '/tmp') + '/llmu-perf-' + port, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ver;
for (let i = 0; i < 50; i++) { try { ver = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); if (ver.length) break; } catch {} await sleep(100); }
const target = ver.find((t) => t.type === 'page');
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pending = new Map();
ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable'); await send('Runtime.enable');
await send('Page.bringToFront'); await send('Emulation.setFocusEmulationEnabled', { enabled: true });
if (process.env.REDUCE) await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
await send("Page.navigate", { url });
await sleep(2500);
// also collect async errors thrown in the page: any one of them counts as a failure
const thrown = [];
ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.method === 'Runtime.exceptionThrown') thrown.push(m.params.exceptionDetails?.exception?.description ?? m.params.exceptionDetails?.text); });
// real mouse drags (through the browser's input pipeline, not script-synthesized events): call window.__drag(x0, y, x1, steps) in the page
await send('Runtime.addBinding', { name: '__dragReq' });
ws.addEventListener('message', async (ev) => {
  const m = JSON.parse(ev.data);
  if (m.method !== 'Runtime.bindingCalled' || m.params.name !== '__dragReq') return;
  const { x0, y, x1, steps } = JSON.parse(m.params.payload);
  const mouse = (type, x, buttons) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 });
  await mouse('mousePressed', x0, 1);
  for (let i = 1; i <= steps; i++) { await mouse('mouseMoved', x0 + ((x1 - x0) * i) / steps, 1); await sleep(16); }
  await mouse('mouseReleased', x1, 0);
  await send('Runtime.evaluate', { expression: 'window.__dragDone && window.__dragDone()' });
});
await send('Runtime.evaluate', { expression: `window.__drag = (x0, y, x1, steps = 20) => new Promise((r) => { window.__dragDone = r; __dragReq(JSON.stringify({ x0, y, x1, steps })); })` });
const expr = readFileSync(file, 'utf8');
const res = await send('Runtime.evaluate', { expression: `(${expr})()`, awaitPromise: true, returnByValue: true });
const val = res.result?.exceptionDetails ? { error: res.result.exceptionDetails.exception?.description ?? res.result.exceptionDetails.text } : res.result?.result?.value;
console.log(JSON.stringify(val, null, 1));
if (thrown.length) console.log('page errors:', thrown);
// a measurement script can return { fail: [...] } listing the assertions that failed
const failed = (val && val.error) || thrown.length || (val && Array.isArray(val.fail) && val.fail.length);
ws.close(); proc.kill();
process.exit(failed ? 1 : 0);
