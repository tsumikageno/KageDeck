import assert from 'node:assert/strict';
import {spawn, type ChildProcess} from 'node:child_process';
import {after, test} from 'node:test';

const port = 4179;
const baseUrl = `http://127.0.0.1:${port}`;
let server: ChildProcess | undefined;

async function waitForServer() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(baseUrl);
      if (response.ok) return response;
    } catch {
      // Vite is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('Vite dev server did not become ready in time.');
}

after(() => {
  server?.kill('SIGTERM');
});

test('application entry and React app are served by the Vite dev server', async () => {
  server = spawn(
    process.execPath,
    [
      'node_modules/vite/bin/vite.js',
      '--host',
      '127.0.0.1',
      '--port',
      String(port),
      '--strictPort',
      '--bypass-lock',
    ],
    {stdio: 'ignore'},
  );

  const pageResponse = await waitForServer();
  const page = await pageResponse.text();
  assert.match(page, /<div id="root"><\/div>/);
  assert.match(page, /\/src\/main\.tsx/);

  const entryResponse = await fetch(`${baseUrl}/src/main.tsx`);
  assert.equal(entryResponse.status, 200);
  const entry = await entryResponse.text();
  assert.match(entry, /createRoot/);
  assert.match(entry, /AppErrorBoundary/);

  const appResponse = await fetch(`${baseUrl}/src/App.tsx`);
  assert.equal(appResponse.status, 200);
  assert.match(await appResponse.text(), /function App/);
});
