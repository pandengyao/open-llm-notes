import assert from 'node:assert/strict';
import { test } from 'node:test';
import { widgetText } from '../../src/i18n/widget-text.ts';

test('widgetText returns the text for a locale that exists', () => {
  const text = widgetText('Foo', { zh: { title: '标题', count: (n) => `${n} 个` } });
  assert.equal(text('zh').title, '标题');
  assert.equal(text().count(3), '3 个'); // the default locale is zh
});

test('widgetText fails instead of falling back to Chinese when a locale is missing', () => {
  const text = widgetText('Foo', { zh: { title: '标题' } });
  assert.throws(() => text('en'), /Foo: no en figure text yet/);
});
