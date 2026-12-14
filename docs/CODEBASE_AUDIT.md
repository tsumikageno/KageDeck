# NOOK (KageDeck) — Codebase Audit

**Audit date:** 2026-12-14  
**Audited branch:** `main`  
**Audited commit:** `a0f041ac1448168490a71a61bbd885d04de15d73`  
(`feat: implement HLS retry mechanism with exponential backoff and unit tests`)

**Audit method:** Static inspection of the repository at the commit above, plus local execution of `npm run typecheck` and `npm test` in a clean clone. No interactive browser runtime testing of the live deployment or full media playback flows was performed. Findings distinguish confirmed code observations from potential residual risks.

---

## 1. Executive Summary and Project Health

**Overall assessment:** Stable and suitable for its intended private, single-user personal media lounge use. NOOK does not require a rewrite.

**Major strengths**
- Thoughtful playback resilience: CORS fallback to a non-graph `Audio` element, Drive progressive streaming with blob fallback, load-id cancellation, and playback-intent tracking so late loads do not auto-play after the user has paused.
- Least-privilege Google Drive integration (`drive.file` scope + Google Picker) with tokens kept in memory and synced only as needed to the Service Worker.
- Explicit, user-controlled offline downloads limited to built-in media, with a 250 MB cap, pinned-item protection from opportunistic eviction, and range-request support.
- Solid URL validation that rejects private/local addresses, embedded credentials, and non-HTTPS cloud media.
- GitHub personal access token stored in `sessionStorage` (tab lifetime) with cleanup of older `localStorage` credentials.
- CI workflow that runs typecheck, unit tests, and production build on push/PR to `main`.
- Reduced-motion support and modal focus management present.

**Major weaknesses**
- Very large core components increase the cost of safe changes: `src/App.tsx` (~2411 lines), `src/components/StagePanel.tsx` (~2051 lines), `src/components/GitHubModal.tsx` (~1806 lines), `src/components/LibraryPanel.tsx` (~1005 lines).
- Testing is primarily unit-level; higher-risk media, Drive, and Service Worker paths lack integration or component coverage.
- Several Firebase/Google Cloud project-side checklist items remain open (documented as console work, not code defects).

**Critical risks that could affect normal usage:** None confirmed. The highest practical residual risks are (1) unbounded HLS retries in the Quick Preview path and (2) the maintainability tax of the largest components when future changes touch playback or library logic.

Previous audit conclusions about unbounded HLS retries in `StagePanel.tsx` are outdated; that path now uses `HlsRetryController` with exponential backoff and a finite budget (commit `a0f041a`).

---

## 2. Functional Reliability

### Confirmed observations (static inspection)

| Severity | Status | Location | Finding | User impact | Recommended action | Regression risk | Validation |
|----------|--------|----------|---------|-------------|--------------------|-----------------|------------|
| Medium | Potential | `src/components/QuickPreviewDock.tsx` ~81–90 | On fatal `NETWORK_ERROR` / `MEDIA_ERROR` the HLS instance calls `startLoad()` / `recoverMediaError()` with no retry budget or backoff. | Prolonged flaky preview streams can keep retrying indefinitely in the background. | Apply the same `HlsRetryController` pattern already used in `StagePanel.tsx`. | Low | Unit or component test that a fatal network error eventually surfaces failure after the budget is exhausted. |
| Low | Potential | `src/utils/audioEngine.ts` (blob cache + loadId), `src/utils/googleDrive.ts` | Blob URL cache is bounded (20 entries) with revoke helpers and load-id cancellation. Rapid source switches remain a classic residual leak window if a late promise resolves after cancellation. | Occasional extra memory until tab close under very rapid switching. | Keep existing cancellation; add a focused regression test for overlapping Drive blob resolutions. | Low | Test that a superseded loadId does not leave an un-revoked blob or start playback. |
| Low | Potential | `public/drive-stream-sw.js` activate handler | `clients.claim()` is called after cache cleanup. A very slow device could theoretically see a brief uncontrolled window on first activation. | Transient “not controlled” state on first load of a new SW. | Acceptable for personal use; optional short post-claim readiness signal already partially mitigated. | Low | Manual check on a slow device or throttled network that shell loads correctly. |

No evidence was found of audio/video pin mixing, unexpected Stage returns on media select, or broken offline shell from the reviewed code. Audio favorites and video pins are stored and restored separately (`favoriteIds` vs `pinnedVideos`).

**HLS in Stage (Live TV):** `StagePanel.tsx` ~483–552 now constructs an `HlsRetryController`, resets on `MANIFEST_PARSED`, and applies exponential backoff with finite network (default 3) and media (default 2) retries before surfacing a user-visible error. Native HLS fallback is also present.

**Audio engine HLS:** Fatal errors reject the load promise rather than looping; this is acceptable for radio-style streams.

**Google Drive:** Progressive Range streaming via SW with automatic blob fallback on error; 401 clears the in-memory token. Tokens are not persisted.

**GitHub / public URL / local:** Private GitHub media uses token-scoped blob fetch with cache; public URLs go through `validateHttpUrl`; local folder and drag-and-drop paths are isolated from the offline download manager.

**Quick Preview & navigation:** Preview dock exists; context preservation was not runtime-tested but code shows dedicated state.

**Watch Later / pins / thumbnails:** Separate stores; thumbnail fallbacks and source icons are implemented.

---

## 3. Security and Privacy

**Severity overall: Low for the intended single-user model.** Actual vulnerabilities were not confirmed; remaining items are configuration recommendations.

| Severity | Status | Location | Finding | User impact | Recommended action | Regression risk | Validation |
|----------|--------|----------|---------|-------------|--------------------|-----------------|------------|
| Low | Informational | `src/App.tsx` ~216–224, `STORAGE_KEYS.TOKEN` | GitHub token lives in `sessionStorage` and older `localStorage` values are cleared on load. | Token dies with the tab; no long-lived browser persistence. | Keep current model. | Low | Confirm token is absent from `localStorage` after load and present only in `sessionStorage` while the tab is open. |
| Low | Informational | `src/utils/googleDrive.ts`, `public/drive-stream-sw.js` | Drive access token is held in memory and posted to the SW via `MessageChannel`. SW clears it on 401. | No durable secret storage. | Keep. Optionally document the postMessage surface. | Low | Confirm SW receives token only from same-origin clients. |
| Low | Informational (config) | `docs/FIREBASE_SECURITY_CHECKLIST.md`, `firebase-applet-config.json` | Firebase web config is public by design. Several project-side items remain unchecked (API key referrer/API restrictions, App Check, authorized domains, etc.). | Theoretical abuse of an unrestricted key if console restrictions are incomplete. | Complete the remaining checklist items in Firebase / Google Cloud consoles. No code change required for the core model. | Low | Verify restricted keys still allow Picker + Drive on production origin; confirm App Check does not block legitimate traffic. |
| Low | Confirmed (positive) | `src/utils/securityValidation.ts`, callers in `mediaSources.ts`, `tvAndMovies.ts`, `LibraryPanel.tsx` | `validateHttpUrl` rejects private/local IPs (IPv4 + IPv6), credentials in URLs, and non-HTTPS for cloud media. Backup import uses `isSafeBackupMediaUrl`. | Prevents accidental or malicious local/private network fetches and credential leakage. | Keep and extend test coverage if new URL entry points are added. | Low | Existing unit tests cover the validator. |
| Low | Confirmed (positive) | Service Worker message handler | SW accepts only `SET_DRIVE_TOKEN` / `CLEAR_DRIVE_TOKEN` and a token request reply; no arbitrary code execution path observed. | Limited attack surface. | Keep message types narrow. | Low | Review any future message types. |

No `dangerouslySetInnerHTML`, `eval`, or equivalent injection surfaces were observed in the reviewed source. User-controlled content is treated as media URLs or file blobs rather than rendered HTML.

**CORS / remote media:** Audio engine explicitly detects CORS failure and falls back to a non-graph element so tainted sources can still play (without visualizer graph). This is intentional and correctly documented in code.

---

## 4. Playback and Media Reliability

**Assessment: Strong for personal use.**

- **HLS initialization and recovery:** Stage path has finite retry budget + user-visible error after exhaustion. Audio path fails fast on fatal error. Quick Preview path is the remaining unbounded case (see §2).
- **Native fallback:** Present for HLS when `Hls.isSupported()` is false.
- **CORS audio:** Explicit fallback element that is never connected to the Web Audio graph.
- **Google Drive progressive streaming:** SW Range proxy + preflight probe + blob fallback with progress reporting and load-id guards.
- **Blob fallback and object URL cleanup:** Bounded cache (20) with revoke on eviction and explicit `revokeTrackBlobUrl`.
- **Rapid source switching:** `currentLoadId` and cancellation flags prevent late loads from starting playback or overwriting state.
- **Memory / cache bounds:** Audio blob cache limited; offline media cache limited to 250 MB with pinned protection.
- **Browser compatibility:** Code comments and fallbacks target Chromium + Android realities (CORS, autoplay, SW controller).

No runtime playback sessions were executed in this audit. Static inspection did not reveal confirmed core playback failures.

---

## 5. Offline and PWA

**Assessment: Well-designed and appropriately scoped.**

- Service Worker lifecycle: install precaches shell + optional precache manifest; activate cleans old `nook-*` caches and claims clients.
- Shell precaching: `/`, `/index.html`, manifest, icons.
- Media cache limits and eviction: 250 MB cap; explicit user downloads are pinned via metadata cache and skipped during opportunistic eviction.
- Protection of user-downloaded media: Confirmed in both `offlineMedia.ts` and SW eviction logic.
- Range request handling: Drive stream path forwards `Range` and returns `content-range` / `accept-ranges`; cached media path supports ranges.
- Offline download eligibility: Strictly same-origin `/media/` or `/assets/` files with approved extensions. Remote Drive, GitHub, radio, live TV, Archive.org, and local-folder files are correctly excluded.
- Quota handling: Checks available quota before download; clear error for files larger than the limit.
- Documented limitations: README accurately states that network-backed sources remain online-only.

Expected online-only behavior is not treated as a bug.

---

## 6. Performance and Architecture

- Progress and loading status are externalized from React state via engine snapshots + subscribers, avoiding unnecessary rerenders on time updates.
- `GitHubModal` is lazy-loaded.
- Large components are the primary maintainability cost. Extraction is recommended only when it creates a clear boundary (e.g., Stage settings drawer / visual resolver, Library filter/export helpers) rather than solely to reduce line count.
- Memoization of expensive derived lists is already present in several places.
- No evidence of per-frame media processing beyond the intended visualizer.

**Recommendation:** Continue extracting coherent pieces only when a change touches them. Prioritize readability and testability over arbitrary splits.

---

## 7. UI and Accessibility

**Assessment: Cohesive and adequate for a personal lounge; further polish is incremental.**

- Responsive layout and mobile-friendly controls are present.
- Keyboard shortcuts are documented and wired.
- Modal focus trap utility (`useModalFocusTrap.ts`) is used.
- ARIA labels, roles, `aria-pressed`, `aria-expanded`, and live regions appear on Stage transport and settings controls.
- Reduced-motion preference is respected in Stage, visualizer, and global CSS.
- Contrast and cozy atmospheric identity (dark theme, rose accents, ambient scenes) are preserved.
- Thumbnail fallbacks and source icons exist.

No critical accessibility blockers were confirmed by static review. Settings/integration surfaces remain dense because they live inside large panels; tighter grouping would be a polish improvement.

---

## 8. Automated Testing and CI

**Existing coverage (51 unit tests, all passing in this audit):**
- Audio engine loading status and cancellation
- HLS retry controller
- Offline media helpers
- Security validation
- Local media ID remapping
- Stream / Drive stream status
- TV / movies / Archive utilities
- Quick preview helpers
- Error boundary
- App startup smoke

**CI:** `.github/workflows/ci.yml` runs `npm ci`, typecheck, tests, and production build on push/PR to `main` with concurrency cancellation.

**Gaps (highest-value additions):**
- Component or integration tests for Stage HLS attach/destroy + retry budget exhaustion.
- Offline download → pinned protection → range playback round-trip.
- Drive token sync to SW and 401 → blob fallback path.
- Library import/export round-trip with mixed local placeholders and unsafe URL rejection.
- Rapid track change while a Drive blob is resolving.

**Validation performed in this audit:** `npm run typecheck` succeeded; `npm test` reported 51 passed, 0 failed.

---

## 9. Prioritized Roadmap

### Phase 1 — Critical security and reliability fixes
- **Scope:** Apply `HlsRetryController` (or equivalent finite budget + backoff) to the Quick Preview HLS error handler in `QuickPreviewDock.tsx`. Optionally surface a clear failure state.
- **Expected benefit:** Eliminates unbounded background retries on flaky preview streams.
- **Risk:** Low.
- **Validation:** Unit/component test that retries stop after the budget; manual check that a bad m3u8 eventually shows failure instead of looping.

### Phase 2 — Playback regression coverage
- **Scope:** Add focused tests for Drive 401 → blob fallback, loadId cancellation during rapid switches, and Stage HLS fatal-error path.
- **Expected benefit:** Prevents regressions in the highest-risk media paths.
- **Risk:** Low (tests only).
- **Validation:** New tests pass in CI.

### Phase 3 — Offline and Service Worker improvements
- **Scope:** Add a test (or lightweight integration) that verifies pinned user downloads are not evicted by opportunistic cache pressure; confirm range responses for cached media.
- **Expected benefit:** Locks in the offline contract.
- **Risk:** Low.
- **Validation:** Tests pass; manual offline reopen after download.

### Phase 4 — Maintainability improvements
- **Scope:** Extract the Stage settings drawer and visual URL resolution logic from `StagePanel.tsx` (behavior-preserving). Extract Library filter/export helpers only if actively modifying that area.
- **Expected benefit:** Safer future changes without altering the cozy Stage experience.
- **Risk:** Medium (UI regression possible).
- **Validation:** Visual and interaction regression check on Stage; existing unit tests remain green.

### Phase 5 — Accessibility and UX polish
- **Scope:** Tighter grouping of dense integration/settings controls; clearer offline status on Stage if desired. Preserve atmospheric identity.
- **Expected benefit:** Reduced cognitive load on secondary surfaces.
- **Risk:** Low.
- **Validation:** Keyboard and screen-reader pass on Stage and primary modals; reduced-motion still respected.

### Phase 6 — Project-side security checklist (console only)
- **Scope:** Complete remaining items in `docs/FIREBASE_SECURITY_CHECKLIST.md` (API key restrictions, App Check, authorized domains, etc.).
- **Expected benefit:** Hardens the public Firebase web config.
- **Risk:** Low if restrictions are tested against production origin.
- **Validation:** Picker + Drive continue to work; App Check does not block legitimate traffic.

---

## Explicit Limitations of This Audit

- Static code inspection plus local typecheck and unit tests only.
- No interactive browser testing of the live deployment (`https://kagedeck.vercel.app/`), no real media playback sessions, and no verification of Firebase/Google Cloud console state beyond the documented checklist.
- Line numbers are approximate and may shift with subsequent commits; file paths are exact.
- No secrets, tokens, or credentials are included in this report.
- Findings are scoped to the private, single-user purpose of NOOK; multi-tenant or commercial-scale concerns were not evaluated.

---

**Conclusion:** NOOK remains a solid, dependable personal media lounge. The recent addition of bounded HLS retries in the Stage path closed the most notable reliability gap from the prior audit. Remaining work is incremental: close the Quick Preview retry loop, add a handful of high-value regression tests, finish the project-side Firebase checklist, and extract coherent pieces from the largest components only when changes touch them. No rewrite is warranted.
