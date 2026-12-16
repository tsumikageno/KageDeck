# Repository guidance

## Project defaults

- This is a React, TypeScript, and Vite personal media app. Keep changes focused and preserve existing playback, saved data, and offline behavior unless the task calls for a change.
- Follow the nearby code style: two-space indentation, single quotes in TypeScript, semicolons, and trailing commas in multiline structures.
- Prefer small, typed helpers over adding more responsibilities to the already large app and Stage components. Extract code when a clear behavior boundary is involved.
- Use browser APIs behind feature checks and clean up event listeners, timers, media elements, object URLs, and HLS instances in effect teardown paths.

## Files and configuration

- Keep browser code in `src/`, static public assets in `public/`, unit tests in `tests/`, and project notes in `docs/`.
- Treat every `VITE_*` value as public browser data. Never put credentials, service account keys, or other secrets in source, committed config, or client environment variables.
- Preserve the existing storage keys and backup formats unless a migration is part of the task.
- Keep `package-lock.json` in sync whenever `package.json` dependencies change.
- Prefer Node-based scripts for repository maintenance commands so they work in Windows, macOS, and Linux shells.

## Validation

- `npm run typecheck` checks TypeScript.
- `npm test` runs the unit tests.
- `npm run build` typechecks and creates a production build.
- Run checks relevant to the changed behavior and say clearly when browser or device checks were not performed.
