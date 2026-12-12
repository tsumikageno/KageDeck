import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidHttpUrl, validateHttpUrl } from '../src/utils/securityValidation';
import { parseGitHubInput } from '../src/utils/githubLoader';
import { normalizeCloudMediaUrl } from '../src/utils/mediaSources';

test('URL validation accepts HTTPS and explicitly allowed HTTP radio URLs', () => {
  assert.equal(validateHttpUrl('https://cdn.example.com/song.mp3').hostname, 'cdn.example.com');
  assert.equal(validateHttpUrl('http://radio.example.com/live', { allowHttp: true }).protocol, 'http:');
  assert.equal(isValidHttpUrl('http://radio.example.com/live'), false);
});

test('URL validation rejects unsafe protocols, credentials, and local targets', () => {
  for (const value of ['javascript:alert(1)', 'file:///etc/passwd', 'https://user:pass@example.com/audio.mp3', 'https://localhost/audio.mp3', 'https://127.0.0.1/audio.mp3', 'https://192.168.1.10/audio.mp3', 'https://10.0.0.2/audio.mp3']) {
    assert.throws(() => validateHttpUrl(value));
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
