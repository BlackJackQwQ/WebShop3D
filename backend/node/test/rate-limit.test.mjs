import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRateLimiter, identifierKey } from '../src/rate-limit.js';

function fakeRes() {
  return {
    headers: {},
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = String(value);
    },
  };
}

test('blocks once the sliding window is full', () => {
  let clock = 1_000_000;
  const limiter = createRateLimiter({
    windowMs: 60_000,
    max: 2,
    now: () => clock,
    message: 'slow down',
  });
  const res = fakeRes();

  limiter.check('ip', res);
  assert.equal(res.headers['ratelimit-remaining'], '2');
  limiter.hit('ip');

  clock += 1_000;
  limiter.check('ip', res);
  assert.equal(res.headers['ratelimit-remaining'], '1');
  limiter.hit('ip');

  clock += 1_000;
  assert.throws(() => limiter.check('ip', res), (error) => {
    assert.equal(error.status, 429);
    assert.equal(error.message, 'slow down');
    assert.match(error.headers['Retry-After'], /^\d+$/);
    return true;
  });
});

test('allows requests again after the window slides', () => {
  let clock = 5_000_000;
  const limiter = createRateLimiter({ windowMs: 10_000, max: 1, now: () => clock });

  limiter.hit('ip');
  assert.throws(() => limiter.check('ip'), (error) => error.status === 429);

  clock += 10_001;
  assert.doesNotThrow(() => limiter.check('ip'));
});

test('reset clears a key after a successful login', () => {
  const limiter = createRateLimiter({ windowMs: 60_000, max: 1 });
  limiter.hit('account');

  limiter.reset('account');
  assert.doesNotThrow(() => limiter.check('account'));
});

test('disabled limiter never blocks or records', () => {
  const limiter = createRateLimiter({ windowMs: 1_000, max: 1, enabled: false });
  const res = fakeRes();

  for (let i = 0; i < 10; i += 1) {
    limiter.check('ip', res);
    limiter.hit('ip');
  }

  assert.doesNotThrow(() => limiter.check('ip'));
  assert.deepEqual(res.headers, {});
});

test('identifierKey normalises and bounds user input', () => {
  assert.equal(identifierKey('  Admin@Example.com '), 'id:admin@example.com');
  assert.equal(identifierKey(''), '');
  assert.equal(identifierKey(null), '');
  assert.equal(identifierKey('x'.repeat(500)).length, 'id:'.length + 100);
});
