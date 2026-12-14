## Nook Improvements

Phase 1 — Rendering isolation
- [x] Isolate high-frequency playback state.
- [x] Prevent unrelated panels from rendering on playback ticks.
- [x] Isolate Google Drive download progress from app-root state.
- [ ] Stabilize callbacks and props across app renders.
- [ ] Measure render frequency before and after.

### Re-audit — baseline `d93704e` plus current working-tree changes
- `App.tsx` keeps `currentTime` and `duration` in refs; its audio time-update listener only writes those refs. `TransportBar` reads progress through `useSyncExternalStore`, so playback ticks do not update `PlayerApp` state or render unrelated panels.
- Core playback handlers use `useCallback`, but the app still passes inline callback props to panels and the child panels are not memoized. Callback/prop stabilization is therefore incomplete.
- Google Drive streaming emits initial/final progress and throttles chunk progress to about 120 ms. Loading status now uses an `audioEngine` external store subscribed to by `TransportBar`, rather than `PlayerApp` state.
- `VideoThumbnail` waits until an item is near the viewport before attempting frame capture. The audit found no evidence that all video thumbnails are eagerly decoded.
- No React Profiler trace was captured, so render frequency and Drive-download impact remain unverified. Local Drive sign-in previously ended with `auth/popup-closed-by-user`; production sign-in later succeeded and `neffex.mp3` played from Stage. A transient “Failed to load because no supported source was found” toast appeared and disappeared during that test.

Phase 2 — Integrations performance
- [x] Defer loading GitHubModal until the modal or its route is first opened.
- [ ] Split individual GitHubModal tab contents into on-demand chunks.
- [x] Mount only the active tab's heavy content.
- [x] Preserve modal behavior and focus management.
- `GitHubModal` is dynamically imported on first use and remains mounted when hidden afterward to preserve its form state. Its tab components still load together in the modal chunk; `ArchiveDiscoveryTabs` remains separately split for TV/music discovery.
- Each tab body is guarded by its active-tab condition; TV/music discovery is only rendered for those tabs, and `ArchiveDiscoveryTabs` renders only the selected TV or music panel.
- Modal mode retains dialog semantics, backdrop close behavior, Escape/Tab handling, initial focus, and focus restoration through `useModalFocusTrap`. The focus hook is disabled for page presentations; no focused test for the hook was found.

Phase 3 — Visual consistency
- [x] Standardize button sizes and radii.
- [x] Unify status badges.
- [x] Consolidate typography scale.
- [x] Preserve Nook's existing colors and identity.

Phase 4 — Management UX
- [x] Simplify Library navigation and promote Offline Downloads to a first-class tab.
- [x] Show offline item count, device storage usage, empty state, errors, and removal actions.
- [x] Improve mobile navigation labels/accessibility and keep the persistent player clear of the mobile navigation.
- [x] Add desktop sidebar navigation and URL-backed Library, Radio, Live TV, Archive, and Integrations pages; keep lightweight actions in dialogs.
- [x] Add a shared Quick Preview dock for eligible audio and visual media from Library and Stage Visuals.
- [x] Keep browsing and active track/visual selection separate from preview; provide native playback/seeking, stop, and explicit “Play in Stage”.
- [x] Pause active audio during audio preview and restore it on dismissal only when the original playback request is still current.

Phase 5 — Runtime optimization
- [x] Keep the visualizer loop stable across playback and opacity changes while honoring visibility and reduced-motion settings.
- [x] Destroy HLS instances on source changes and teardown across Stage, audio, Quick Preview, and stream checks.
- [x] Revoke local media object URLs on teardown, including canceled IndexedDB loads.
- [x] Debounce preference writes and flush pending settings on `pagehide`.
- [x] Avoid virtualization unless profiling provides evidence that it is needed.

Phase 6 — Regression and acceptance testing
- [x] Add audio-engine and direct-video playback-path regression coverage.
- [x] Run an authenticated Google Drive round-trip with a test account.
- [ ] Run an authenticated GitHub round-trip with a test account.
- [x] Test offline download, listing, removal, and supported-URL restrictions.
- [x] Verify PWA registration, manifest, and cached app shell in the browser.
- [x] Smoke-test desktop and mobile layouts and the primary destination pages.
