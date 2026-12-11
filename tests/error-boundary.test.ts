import assert from 'node:assert/strict';
import {test} from 'node:test';
import {AppErrorBoundary} from '../src/components/AppErrorBoundary';

test('error boundary converts a render error into recoverable state', () => {
  const error = new Error('simulated component failure');
  const state = AppErrorBoundary.getDerivedStateFromError(error);
  assert.equal(state.error, error);
});
