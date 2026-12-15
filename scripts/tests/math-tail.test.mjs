import test from 'node:test';
import assert from 'node:assert/strict';
import rehypeMathTail from '../../src/lib/rehype-math-tail.mjs';

const text = (value) => ({ type: 'text', value });
const span = (name, ...children) => ({ type: 'element', tagName: 'span', properties: { className: [name] }, children });

test('explicit MDX paragraph tags use name rather than tagName', () => {
  const k = span('katex', text('x'));
  const node = { type: 'mdxJsxFlowElement', name: 'p', children: [k, text('。')] };
  rehypeMathTail()(node);
  assert.deepEqual(node.children, [span('math-tail', k, text('。'))]);
});

test('closing punctuation stays with inline math without changing the formula or surrounding text', () => {
  const a = span('katex', text('a')), b = span('katex', text('b'));
  const p = { tagName: 'p', children: [a, text('），下一项 '), b, text('。')] };
  rehypeMathTail()(p);
  assert.deepEqual(p.children, [span('math-tail', a, text('），')), text('下一项 '), span('math-tail', b, text('。'))]);
});

test('ordinary prose and punctuation following display math are not rewritten', () => {
  const math = span('katex', text('x'));
  const p = { tagName: 'p', children: [math, text('（说明）'), span('katex-display', math), text('。')] };
  const original = structuredClone(p);
  rehypeMathTail()(p);
  assert.deepEqual(p, original);
});
