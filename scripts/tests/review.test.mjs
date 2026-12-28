import assert from 'node:assert/strict';
import test from 'node:test';
import { reviewed, revision } from '../../src/lib/review.ts';

const body = 'unit test';
const key = 'zh/example';
const record = { reviewer: 'simulation', date: '2000-01-01', sha256: revision(body) };
const ledger = { [key]: record };

test('unwritten and unapproved work cannot opt itself in', () => {
  for (const status of ['draft', 'review']) assert.equal(reviewed(key, status, body, ledger), false);
  assert.throws(() => reviewed(key, 'verified', body, ledger), /Invalid/);
  assert.throws(() => reviewed(key, 'published', body, {}), /review/);
  assert.throws(
    () => reviewed(key, 'published', body, { [key]: { ...record, reviewer: ' ' } }),
    /review/,
  );
});
test('approval is local to a single manuscript revision and locale', () => {
  assert.equal(reviewed(key, 'published', body, ledger), true);
  assert.equal(record.verified, undefined);
  assert.throws(() => reviewed('en/example', 'published', body, ledger), /review/);
  assert.throws(() => reviewed(key, 'published', body + ' edit', ledger), /stale/);
});
