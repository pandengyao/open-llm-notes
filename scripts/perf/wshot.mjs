// Screenshot one interactive figure: node scripts/perf/wshot.mjs <url> <output.png> [widget index=0] [width=1440] [dark]
// Uses the Chrome DevTools Protocol: scroll to the figure, wait for it to hydrate, then capture its bounding box. Uses only Node's built-in fetch and WebSocket.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const [url, out, nth = '0', w = '1440', dark] = process.argv.slice(2);
const CH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const port = 9800 + Math.floor(Math.random() * 150);
const proc = spawn(CH, ['--headless=new', `--remote-debugging-port=${port}`, `--window-size=${w},1000`, '--hide-scrollbars', '--user-data-dir=' + (process.env.TMPDIR || '/tmp') + '/llmu-ws-' + port, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let list;
for (let i = 0; i < 50; i++) { try { list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); if (list.length) break; } catch {} await sleep(100); }
const ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pend = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable'); await send('Page.bringToFront');
if (dark) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
await send('Page.navigate', { url }); await sleep(2500);
const expr = `(async () => { const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let y = 0; y < document.documentElement.scrollHeight; y += 700) { window.scrollTo(0, y); await sleep(90); }
  const els = [...document.querySelectorAll('astro-island')].filter((e) => !/Search|Predict/.test(e.getAttribute('component-url') || ''));
  const el = els[${+nth}]; if (!el) return null; const fig = el.querySelector('figure') || el;
  fig.scrollIntoView({ block: 'start' }); await sleep(1200);
  const r = fig.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height, n: els.length }; })()`;
const res = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
const b = res.result?.result?.value;
if (!b) { console.log('no widget', nth); proc.kill(); process.exit(1); }
const pad = 12;
const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: Math.max(0, b.x - pad), y: Math.max(0, b.y - pad), width: b.w + 2 * pad, height: b.h + 2 * pad, scale: 1 } });
writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
console.log(JSON.stringify({ out, widgets: b.n, w: Math.round(b.w), h: Math.round(b.h) }));
ws.close(); proc.kill(); process.exit(0);
