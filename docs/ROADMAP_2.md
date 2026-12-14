## Nook Improvements

Phase 1 — Rendering isolation
- Isolate high-frequency playback state.
- Prevent unrelated panels from rendering on playback ticks.
- Stabilize callbacks and props.
- Measure render frequency before and after.

Phase 2 — Integrations performance
- Lazy-load GitHubModal tab contents.
- Mount only the active tab's heavy content.
- Preserve modal behavior and focus management.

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
- Visualizer lifecycle improvements.
- HLS instance management.
- Media resource cleanup.
- Storage write optimization.
- Virtualization only when profiling demonstrates a need.

Phase 6 — Regression and acceptance testing
- Audio and video playback.
- Google Drive and GitHub.
- Offline downloads.
- PWA behavior.
- Mobile and desktop.
