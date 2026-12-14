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
- Simplify LibraryPanel.
- Make Offline Downloads easier to discover.
- Reduce unnecessary nested sections.
- Improve mobile navigation and TransportBar.
- Add Quick Preview so users can sample audio/video without leaving the page they are browsing.
  - Keep the current page and scroll position while previewing.
  - Provide compact playback controls (play/pause and seeking) with a clear dismiss/stop action.
  - Offer an explicit “Play in Stage” action for the full viewing/listening experience.
  - Keep preview behavior separate from the existing Play in Stage flow; preserve playback reliability and avoid accidental navigation.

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
