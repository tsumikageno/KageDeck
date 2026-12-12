import test from 'node:test';
import assert from 'node:assert/strict';
import { isSafeBackupMediaUrl, isValidHttpUrl, validateHttpUrl } from '../src/utils/securityValidation';
import { parseGitHubInput } from '../src/utils/githubLoader';
import { normalizeCloudMediaUrl } from '../src/utils/mediaSources';

test('URL validation accepts HTTPS, legitimate fc/fd hostnames, and explicitly allowed HTTP radio URLs', () => {
  assert.equal(validateHttpUrl('https://cdn.example.com/song.mp3').hostname, 'cdn.example.com');
  assert.equal(validateHttpUrl('https://fc2.com/stream.mp3').hostname, 'fc2.com');
  assert.equal(validateHttpUrl('https://fda.gov/media.mp4').hostname, 'fda.gov');
  assert.equal(validateHttpUrl('http://radio.example.com/live', { allowHttp: true }).protocol, 'http:');
  assert.equal(isValidHttpUrl('http://radio.example.com/live'), false);
});

test('URL validation rejects unsafe protocols, credentials, and local IPv4/IPv6 targets', () => {
  for (const value of [
    'javascript:alert(1)',
    'file:///etc/passwd',
    'https://user:pass@example.com/audio.mp3',
    'https://localhost/audio.mp3',
    'https://127.0.0.1/audio.mp3',
    'https://192.168.1.10/audio.mp3',
    'https://10.0.0.2/audio.mp3',
    'https://[::]/a.mp3',
    'https://[::1]/a.mp3',
    'https://[0:0:0:0:0:0:0:1]/a.mp3',
    'https://[fc00::1]/a.mp3',
    'https://[fd12:3456::1]/a.mp3',
    'https://[fe80::1]/a.mp3',
    'https://[febf::1]/a.mp3',
    'https://[::ffff:127.0.0.1]/a.mp3',
    'https://[::ffff:7f00:1]/a.mp3',
  ]) {
    assert.throws(() => validateHttpUrl(value), `Expected rejection for ${value}`);
  }
});

test('isSafeBackupMediaUrl permits safe relative media paths and validated URLs while rejecting unsafe inputs', () => {
  assert.equal(isSafeBackupMediaUrl('/media/video/default_visualizer.mp4'), true);
  assert.equal(isSafeBackupMediaUrl('/assets/track.mp3'), true);
  assert.equal(isSafeBackupMediaUrl('https://cdn.example.com/song.mp3'), true);
  assert.equal(isSafeBackupMediaUrl('http://radio.example.com/live', { allowHttp: true }), true);
  assert.equal(isSafeBackupMediaUrl('http://radio.example.com/live'), false);

  for (const unsafe of [
    '',
    'blob:https://kagedeck.vercel.app/1234',
    'data:audio/mpeg;base64,AAAA',
    '//evil.com/x.mp3',
    '/media/../secret',
    '/media\\foo',
    'https://localhost/x.mp3',
    'https://user:pass@cdn.example.com/x.mp3',
  ]) {
    assert.equal(isSafeBackupMediaUrl(unsafe, { allowHttp: true }), false, `Expected rejection for ${unsafe}`);
  }
});

test('GitHub parser accepts canonical HTTPS GitHub links and repo slugs', () => {
  assert.equal(parseGitHubInput('octocat/Hello-World')?.repo, 'Hello-World');
  assert.equal(parseGitHubInput('https://github.com/octocat/Hello-World/tree/main/music')?.folder, 'music');
  assert.equal(parseGitHubInput('https://raw.githubusercontent.com/octocat/Hello-World/main/song.mp3')?.kind, 'raw-file');
});

test('GitHub parser rejects lookalike hosts and insecure URLs', () => {
  assert.equal(parseGitHubInput('https://github.com.evil.example/octocat/repo'), null);
  assert.equal(parseGitHubInput('http://github.com/octocat/repo'), null);
  assert.equal(parseGitHubInput('https://user@github.com/octocat/repo'), null);
});

test('public media URLs accept any safe HTTPS host and preserve Dropbox normalization', () => {
  assert.equal(normalizeCloudMediaUrl('https://www.dropbox.com/s/example/file.mp3?dl=0').url.includes('raw=1'), true);
  assert.equal(normalizeCloudMediaUrl('https://media.example.net/audio/song.mp3').provider, 'cloud');
  assert.equal(normalizeCloudMediaUrl('https://cdn.other-site.org/video/loop.mp4').url, 'https://cdn.other-site.org/video/loop.mp4');
  assert.throws(() => normalizeCloudMediaUrl('http://s3.amazonaws.com/bucket/file.mp3'));
  assert.throws(() => normalizeCloudMediaUrl('https://localhost/audio.mp3'));
});
