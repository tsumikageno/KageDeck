import { rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repositoryRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));

for (const target of ['dist', 'server.js']) {
  rmSync(resolve(repositoryRoot, target), { force: true, recursive: true });
}
