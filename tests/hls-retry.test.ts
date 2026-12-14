import assert from 'node:assert/strict';
import test from 'node:test';
import { HlsRetryController } from '../src/utils/hlsRetry';

test('HlsRetryController applies bounded exponential backoff for network errors', () => {
  const retry = new HlsRetryController(3, 2, 1000);

  assert.equal(retry.nextDelay('network'), 1000);
  assert.equal(retry.nextDelay('network'), 2000);
  assert.equal(retry.nextDelay('network'), 4000);
  assert.equal(retry.nextDelay('network'), null);
});

test('HlsRetryController applies a separate bounded budget for media errors', () => {
  const retry = new HlsRetryController(3, 2, 500);

  assert.equal(retry.nextDelay('media'), 500);
  assert.equal(retry.nextDelay('media'), 1000);
  assert.equal(retry.nextDelay('media'), null);
});

test('HlsRetryController resets both budgets after a manifest is recovered', () => {
  const retry = new HlsRetryController(3, 2, 1000);

  retry.nextDelay('network');
  retry.nextDelay('media');
  retry.reset();

  assert.equal(retry.nextDelay('network'), 1000);
  assert.equal(retry.nextDelay('media'), 1000);
});
