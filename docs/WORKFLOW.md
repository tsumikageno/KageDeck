## Engineering workflow and merge rules

These rules apply to every Nook improvement phase and every code change, including small fixes.

### Before implementation
- Start from the latest `main` and create a focused feature branch.
- Inspect the existing implementation and identify affected files and behavior before editing.
- Keep changes small and phase-scoped. Do not bundle unrelated cleanup or speculative refactors.
- Preserve existing features, playback reliability, saved data, localStorage keys, media URLs, and established Service Worker behavior unless a change explicitly requires otherwise.
- Record the intended behavior, risks, and validation plan before implementation.

### Pull request is required
- Do not commit implementation changes directly to `main`.
- Open a Pull Request for every implementation change, targeting `main`.
- Use a clear title and describe the scope, behavior changes, safeguards, and tests performed.
- Keep the PR focused and review the complete diff for accidental or unrelated changes.
- Do not merge a PR just because the code has been committed or the preview appears to work.

#### Owner-approved direct-to-main exception
The PR path remains the default. The project owner may explicitly approve skipping the PR for a specific, narrowly scoped change before it is committed. This exception skips only the PR; it does not waive required checks, manual regression testing, merge approval, or post-merge verification.
- Record the approval, scope, and reason in the completion report.
- Run all applicable checks and regression tests; never use this exception to bypass a failing or pending required check.
- Verify and report main-branch CI and deployment results after the change.
- Approval is specific to that change; prior exceptions do not grant standing permission.

### Required checks before merge
All applicable checks must pass before merging:
- GitHub Actions / CI checks, including typecheck, automated tests, and production build.
- Vercel preview deployment must complete successfully when a preview is generated.
- Review any failed, skipped, or pending checks; pending is not a pass.
- Complete the relevant manual regression tests for the affected feature.
- For performance work, compare before/after behavior with React Profiler or another appropriate measurement. Do not claim a performance improvement without evidence.
- Resolve review comments and inspect the final PR diff after the last changes.

**Never merge while a required check is failing or pending.** If a check is unavailable or cannot run, document the reason and pause for an explicit decision rather than treating it as passed.

### Merge approval
- The project owner gives the final approval to merge.
- The assistant may prepare, implement, inspect, and validate changes, but must not merge on the owner's behalf without explicit approval.
- After merge, verify the main-branch CI/deployment result and report the exact outcome. Do not claim production deployment succeeded until it is confirmed.

### Completion report
For each PR, report:
- PR link, branch, and files changed.
- What changed and what was intentionally left untouched.
- CI and deployment status, distinguishing passed, failed, pending, and not run.
- Manual tests completed and tests still outstanding.
- Known limitations or risks.

### Stop-and-ask conditions
Pause before proceeding if:
- The safest implementation requires a broad architectural rewrite.
- Existing behavior or saved user data may be affected unexpectedly.
- A required check fails and the cause is not understood.
- The change expands beyond the agreed phase or scope.
