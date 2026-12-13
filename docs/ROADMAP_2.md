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
- Standardize button sizes and radii.
- Unify status badges.
- Consolidate typography scale.
- Preserve Nook's existing colors and identity.

Phase 4 — Management UX
- Simplify LibraryPanel.
- Make Offline Downloads easier to discover.
- Reduce unnecessary nested sections.
- Improve mobile navigation and TransportBar.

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
