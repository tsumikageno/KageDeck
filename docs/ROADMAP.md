# Nook Product Roadmap

**Last checked against the codebase:** 2026-12-19
**Repository:** [tsumikageno/KageDeck](https://github.com/tsumikageno/KageDeck)

This is the single roadmap for shipped work, active follow-ups, and known constraints. Implementation status below was checked against the current `chore/codebase-quick-wins` checkout. It is not, by itself, evidence that a change was merged, deployed, profiled, or manually tested. Owner-reported and device-level validation is labeled separately.

## Current status

- **Phase 3 — Playback and library reliability:** complete.
- **Phase 4B (1–4) — Stage experience and performance polish:** complete (PRs #16–#21).
- **Phase 4C — Accessibility and responsive QA:** implemented.
- **Phase 4D — Persistence and local media portability:** implemented.
- **Phase 4E — Runtime performance optimizations:** implemented.
- **Nook Improvements Phases 3–5 — Visual consistency, management UX, runtime optimization:** implemented.
- **HLS retry reliability:** Stage and Quick Preview use bounded network/media retry budgets, exponential backoff, final recovery messaging, and shared retry-controller unit coverage.
- **Open engineering follow-ups:** complete Firebase/Google Cloud console restrictions and App Check review, stabilize remaining app-to-panel callbacks/props, measure rendering with a profiler, consider splitting GitHubModal tab bodies into separate chunks, and complete an authenticated GitHub round-trip.
- **Stage Browse Home:** implemented with responsive rails/grids, unified local search, Featured Radio, mini-player continuity, reusable loading shells, and local activity-based recommendations. See [Browse Home](./BROWSE_HOME.md).

## Nook Improvements

### Phase 1 — Rendering isolation

**Implemented in code**

- Playback progress is held outside `PlayerApp` state; `TransportBar` subscribes directly to the audio engine's progress store, so playback ticks do not rerender the app and unrelated panels.
- Google Drive streaming progress is isolated from app-root state and throttled while chunks are downloaded.
- Video thumbnail frame capture is deferred until the thumbnail approaches the viewport.

**Still open / unverified**

- Stabilize remaining callback and prop identities across app renders. Core playback handlers use `useCallback`, but several panel props remain inline and child panels are not memoized.
- Capture before/after React Profiler (or equivalent) evidence for render frequency and Drive-download impact. No profiler trace is recorded.

### Phase 2 — Integrations performance

**Implemented in code**

- `GitHubModal` is dynamically imported when first needed and remains mounted after first use to preserve form state.
- Only the active tab's content is rendered; Archive TV/music discovery is separately lazy-loaded and renders only the selected panel.
- Modal behavior and focus management are retained.

**Still open**

- Split individual `GitHubModal` tab bodies into on-demand chunks. The tab bodies currently share the modal chunk.
- Add focused automated coverage for `useModalFocusTrap`; no dedicated hook test is present.

### Phase 3 — Visual consistency

- Standardized button sizes and radii, status badges, and typography while preserving Nook's existing colors and identity.

### Phase 4 — Management UX

- Simplified Library navigation and promoted Offline Downloads to a first-class tab, with item count, storage use, empty/error states, and removal actions.
- Improved mobile navigation labels/accessibility and kept the persistent player clear of mobile navigation.
- Added desktop sidebar navigation and URL-backed Library, Radio, Live TV, Archive, and Integrations destinations; lightweight actions remain in dialogs.
- Added a shared Quick Preview dock for eligible audio and visual media from Library and Stage Visuals. Browsing/selection remains separate from preview; preview supports native playback/seeking, stop, and explicit “Play in Stage”.
- Audio preview pauses Stage audio and restores it on dismissal only when the original playback request is still current.

### Phase 5 — Runtime optimization

- Kept the visualizer loop stable across playback and opacity changes while respecting page visibility and reduced-motion preferences.
- Destroyed HLS instances on source changes and teardown across Stage, audio, Quick Preview, and stream checks.
- Revoked local media object URLs on teardown, including canceled IndexedDB loads.
- Debounced preference writes and flushes pending settings on `pagehide`.
- Avoided virtualization in the absence of profiling evidence that it is needed.

### Phase 6 — Regression and acceptance

**Automated/code-level coverage present**

- Audio-engine and direct-video playback-path regression coverage.
- Offline download, listing/removal, and supported-URL restriction tests.
- HLS retry-budget coverage for bounded network retries, bounded media retries, and reset behavior after successful manifest recovery.

**Manual validation status from the prior roadmap**

- Authenticated Google Drive round-trip with a test account: reported complete; production sign-in and Stage playback were also reported successful.
- PWA registration, manifest, and cached app shell; desktop/mobile layouts and primary destinations: reported smoke-tested.
- Authenticated GitHub round-trip with a test account: still outstanding.

## Completed product milestones

### Foundation and integrations

- **PR #1 — SEO and brand navigation:** metadata, structured data, sitemap/robots support (including `/privacy` and `/terms`), and Kage no Tsumi navigation.
- **PR #2 — Stability foundation:** GitHub Actions checks, TypeScript validation, unit tests, and an application error boundary.
- **PR #3 — Credential and media URL hardening:** tab-scoped GitHub token handling and HTTP(S)/IPv4/IPv6 URL validation, including backup import/export and IPTV M3U parsing.
- **PR #4 — Google Drive least-privilege access and Service Worker streaming:** Picker with `drive.file` scope, memory-only tokens, and `public/drive-stream-sw.js` HTTP Range streaming with bounded blob fallback cache.
- **PR #5 — Dedicated Google Picker API key:** `VITE_GOOGLE_PICKER_API_KEY`, separate from `firebase-applet-config.json`.
- **PRs #6–#7 — Legal pages and direct routes:** Privacy Policy, Terms of Service, and SPA route support.
- **PRs #8–#10 — Navigation, destinations, and Integrations Center:** responsive navigation, Live Radio/Live TV/Archive/Integrations views, and Source modal tabs.
- **PR #14 — Stage asset discovery:** searchable visual asset library and asset-type filters.
- **PR #15 — Phase 3C playback reliability:** safer stopped/error states, HLS cleanup and cancellation, stale-event protection, safer shuffle selection, and abort-safe on-demand stream availability probes.

### Stage experience and reliability

- **PR #16 / Phase 4B-1 — Stage UI and Controls:** quick visualizer presets and accessible Stage controls.
- **PR #17 — Favorite and Watch Later icon consistency.**
- **PR #18 / Phase 4B-2 — Visual Experience:** media entrance transitions, loading feedback, live tuning feedback, and Watch Mode paused state, with reduced-motion support.
- **PR #19 / Phase 4B-3 — Viewing Experience:** mobile fullscreen safe areas, HUD auto-hide/reveal, touch and keyboard recovery, dynamic viewport sizing, and reduced-motion handling.
- **PR #20 / Phase 4B-4 — Visualizer Visibility Pausing:** pauses Stage visualizer animation when the tab is hidden or scrolled out of view and resets delta timing on resume.
- **PR #21 — Stage video sound controls and layout:** compact video-volume popover; ordered top controls (Volume → Theater → Fullscreen → Settings); separate subtitle and visualizer controls; custom `.srt`/`.vtt` priority over HLS tracks.

### Library, accessibility, portability, and performance

- **Library reliability and URL validation:** canonical Live TV/Archive Watch Later pin deduplication, persistent header export/import status alerts, clean removal of favorite/stream entries and local `blob:` revocation, and inline Visual Loops validation feedback.
- **Phase 4C — Accessibility and responsive QA:** shared `useModalFocusTrap` (`Escape`, Tab wrap, and focus restore) across Stage Settings, Video Sound, Integrations, Shortcuts, and TopBar drawer; right-anchored mobile video popover; accessible mobile TransportBar controls; `aria-pressed` states and larger hit targets; modifier/modal-safe global shortcuts; reduced-motion support for scrolling, CSS animations, canvas, and beat pulse.
- **Phase 4D — Persistence and local media portability:** deterministic `local:`/`local-vid:` IDs, explicit `Device-local` labels, JSON v2 `localPlaceholders` backup manifests, automatic relinking on file/folder match, and in-app relink actions in Saved.
- **Phase 4E — Performance optimizations:** cached `horizon` gradients; visibility/IntersectionObserver pausing for GIF and beat-pulse animation; single-decode blurred image backdrop for portrait GIFs; synchronized portrait backdrop video playback/seeking; IntersectionObserver-gated lazy video thumbnails; whole-second `timeupdate` quantization; bounded LRU `blob:` URL caches.
- **Visual consistency:** standardized controls, badges, and typography while retaining the existing visual identity.
- **Management UX:** first-class offline downloads, responsive navigation, URL-backed destinations, and shared Quick Preview.
- **Runtime optimization:** stable visualizer loop, HLS teardown, object URL cleanup, debounced preference persistence, and evidence-based restraint on virtualization.
- **2026-12-14 — HLS network recovery hardening:** added separate bounded retry budgets and exponential backoff for fatal HLS network/media errors, destroy-and-explain behavior after exhaustion, retry timer cleanup on source teardown, and accessible final error states in Stage.

## Known follow-ups and constraints

1. **Google Drive OAuth audience and console checks:** The repository owner reported that `VITE_GOOGLE_PICKER_API_KEY` is configured in Vercel production and that Picker API/Drive playback for audio and video were verified end-to-end. Google Drive OAuth sign-in remains limited to the owner/configured test user until OAuth consent-screen verification and public publishing are complete. Continue auditing API key referrer restrictions and Firebase App Check in the consoles ([Firebase security checklist](./FIREBASE_SECURITY_CHECKLIST.md)).
2. **Cross-device local media:** JSON backups cannot contain local file bytes. Backups preserve `localPlaceholders`; matching files/folders must be relinked in Saved on the other device.
3. **Stream status interpretation:** An “Unavailable” browser probe may mean the provider is offline or browser playback is blocked (for example, by CORS); it is not definitive server-side uptime monitoring.
4. **Device-level regression coverage:** Continue manual spot-checks on mobile Brave/Chrome and desktop, including portrait/landscape, fullscreen, Theater, captions, and real stream playback when Stage or playback code changes.
5. **GitHub authenticated integration:** Complete the authenticated test-account round-trip; automated parser/URL tests do not replace this end-to-end check.

## Working agreements

- Keep changes scoped to focused pull requests.
- Preserve existing playback and media-source behavior unless a task explicitly changes it.
- Run TypeScript checks, unit tests, and production build for code changes; report manual device checks separately from CI.
- Prefer measured performance work over speculative rewrites.
- Do not merge a PR until its preview and required checks have been reviewed.
- Follow the detailed review, merge, validation, and completion-report requirements in [docs/WORKFLOW.md](./WORKFLOW.md).
