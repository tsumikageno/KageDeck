# KageDeck Product Roadmap

**Last updated:** 2026-12-12  
**Repository:** [tsumikageno/KageDeck](https://github.com/tsumikageno/KageDeck)

This document records shipped work, the active milestone, and known follow-ups. “Done” means merged to `main`; open pull requests are tracked separately. Proposed future work is not a commitment or a claim that the feature is already planned.

## Current status

- **Phase 3 — Playback and library reliability:** complete.
- **Phase 4B — Stage experience:** in progress; 4B-1 through 4B-3 are merged.
- **Phase 4B-4 — Performance polish:** implementation is in open PR #20; CI passed, but manual verification and merge are still outstanding.
- **Stage video sound and control layout:** merged in PR #21.

## Completed milestones

### Product foundation

- **PR #1 — SEO and brand navigation:** metadata, structured data, sitemap/robots support, and Kage no Tsumi navigation.
- **PR #2 — Stability foundation:** GitHub Actions checks, TypeScript validation, test coverage, and an application error boundary.
- **PR #3 — Credential and media URL hardening:** safer tab-scoped GitHub token handling and URL validation.
- **PR #4 — Google Drive least-privilege access:** Google Picker and the `drive.file` scope; users explicitly select files rather than granting broad Drive browsing.
- **PR #5 — Dedicated Google Picker API key:** separate configuration for Picker.
- **PR #6 and #7 — Legal pages and direct routes:** Privacy Policy, Terms of Service, and SPA route support.
- **PR #8 and #9 — Navigation and destination separation:** responsive navigation and distinct Live Radio, Live TV, Archive, and Integrations destinations.
- **PR #10 — Integrations Center:** consolidated media connection experience.

### Library, playback, and discovery

- **PR #14 — Stage asset discovery:** searchable visual asset library and asset-type filters.
- **PR #15 — Phase 3C playback reliability:** safer stopped/error states, HLS cleanup and cancellation, stale-event protection, safer shuffle selection, and on-demand browser playback checks for radio and TV streams.
- **PR #16 / Phase 4B-1 — Stage UI and Controls:** quick visualizer presets and accessible Stage controls.
- **PR #17 — Favorite and Watch Later icon consistency.**
- **PR #18 / Phase 4B-2 — Visual Experience:** media entrance transitions, loading feedback, live tuning feedback, and Watch Mode paused state, with reduced-motion support.
- **PR #19 / Phase 4B-3 — Viewing Experience:** mobile fullscreen safe areas, HUD auto-hide/reveal, touch and keyboard recovery, dynamic viewport sizing, and reduced-motion handling.
- **PR #21 — Stage video sound controls and layout:** compact video-volume popover, ordered top controls (**Volume → Theater → Fullscreen → Settings**), and separated bottom controls for subtitles and visualizer presets. The subtitle controls remain at the bottom-right; the visualizer preset group is right-aligned on mobile. Video sound controls remain video-only; MP3 playback behavior was not changed.

### Library persistence

- Radio favorites are shared between Live Radio and Library.
- Video Watch Later pins are available in the relevant Library and Visual Loops experiences.
- Library JSON backup/import covers audio favorites and video pins; imports merge with existing saved items.
- Local file bytes and browser blob URLs are device-local and are not portable in that JSON backup; files may need to be reselected on another device.

## Active work

### Phase 4B-4 — Performance Polish

**Open PR:** [#20 — Pause Stage visualizer when it is not visible](https://github.com/tsumikageno/KageDeck/pull/20)

Implemented:
- Stop the visualizer animation loop while the browser tab is hidden.
- Pause canvas rendering while the Stage is outside the viewport.
- Resume rendering when visible, resetting frame timing to avoid a catch-up delta.
- Preserve existing visualizer styles, FPS settings, audio response, and reduced-motion behavior.

Status:
- GitHub Actions **KageDeck Stability Checks passed** for the PR head commit checked on 2026-12-12.
- Still required before calling this milestone complete: manually verify visible animation, tab hide/return, scroll out/in, and the supported visualizer styles/FPS settings; then review and merge PR #20.

## Known follow-ups and constraints

These are outstanding checks or product limitations, not claims of broken functionality:

1. **Finish Phase 4B-4:** complete the manual performance checks and merge PR #20.
2. **Production integration configuration:** confirm the Google Cloud OAuth, Picker API, API-key restrictions, Firebase rules/App Check, and deployed environment variables are correctly configured in the relevant consoles. Repository code cannot complete those external console steps by itself. See [Firebase security checklist](./FIREBASE_SECURITY_CHECKLIST.md) and the Google Drive setup section in the README.
3. **Cross-device local media:** local files and blob URLs cannot be transferred by the Library JSON backup. A future improvement could make this limitation more explicit in the export/import experience or provide a portable re-linking workflow.
4. **Stream status interpretation:** an “Unavailable” browser probe can mean the provider is offline or that browser playback is blocked (for example by CORS); it is not a definitive server-side uptime check.
5. **Device-level regression coverage:** continue checking mobile Brave/Chrome, desktop, portrait/landscape, fullscreen, Theater, captions, and real stream playback when Stage or playback code changes.

## Suggested next roadmap

After Phase 4B-4 is verified and merged, the next phase should be selected from observed user needs and actual bottlenecks rather than starting a broad rewrite. Candidate areas:

- **4C — Accessibility and responsive QA:** keyboard/focus review, screen-reader labels, touch target consistency, and a repeatable desktop/mobile regression checklist.
- **4D — Persistence and portability:** clearer local-media limitations and a smoother cross-device re-linking experience.
- **4E — Performance measurement:** profile real devices and large libraries first, then optimize only measured bottlenecks.

These are suggestions for prioritization, not approved or implemented milestones.

## Working agreements

- Keep changes scoped to focused pull requests.
- Preserve existing playback and media-source behavior unless a task explicitly changes it.
- Run TypeScript checks, tests, and production build for code changes; report manual device checks separately from CI.
- Prefer measured performance work over speculative rewrites.
- Do not merge a PR until its preview and required checks have been reviewed.
