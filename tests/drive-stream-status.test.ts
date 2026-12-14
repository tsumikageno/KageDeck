import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getDriveStreamSnapshot,
  publishDriveStreamStatus,
  subscribeDriveStream,
} from '../src/utils/driveStreamStatus';

test('Drive stream status publishes stable snapshots and subscriptions', () => {
  const snapshots: ReturnType<typeof getDriveStreamSnapshot>[] = [];
  const unsubscribe = subscribeDriveStream(() => {
    snapshots.push(getDriveStreamSnapshot());
  });

  publishDriveStreamStatus('streamError', 'Test stream failure');
  assert.equal(getDriveStreamSnapshot().status, 'streamError');
  assert.equal(getDriveStreamSnapshot().message, 'Test stream failure');
  assert.equal(snapshots.length, 1);

  unsubscribe();
  publishDriveStreamStatus('connected');
  assert.equal(snapshots.length, 1);
});
