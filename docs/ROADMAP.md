# KageDeck Product Roadmap

**Last updated:** 2026-12-12  
**Repository:** [tsumikageno/KageDeck](https://github.com/tsumikageno/KageDeck)

This document records shipped work, the active milestone, and known follow-ups. “Done” means merged to `main`; open pull requests are tracked separately. Proposed future work is not a commitment or a claim that the feature is already planned.

## Current status

- **Phase 3 — Playback and library reliability:** complete.
- **Phase 4B (1–4) — Stage experience & performance polish:** complete (4B-1 through 4B-4 and PR #21 merged).
- **Phase 4C — Accessibility & responsive QA:** implemented (`useModalFocusTrap`, ARIA states, mobile TransportBar/Stage popover fixes, keyboard/focus visibility, reduced-motion support).
- **Phase 4D — Local media portability & re-linking:** implemented (deterministic local IDs, `Device-local` indicators, JSON backup manifest placeholders with cross-device re-link actions).
- **Phase 4E — Performance optimizations:** implemented (gradient caching, off-screen/hidden RAF pausing for visualizer/GIF/beat-pulse, lazy video thumbnail observers, portrait GIF single-decode backdrop, timeupdate quantization, bounded blob caches).

## Completed milestones

### Product foundation

- **PR #1 — SEO and brand navigation:** metadata, structured data, sitemap/robots support (including `/privacy` and `/terms`), and Kage no Tsumi navigation.
- **PR #2 — Stability foundation:** GitHub Actions checks, TypeScript validation, unit test coverage, and an application error boundary.
- **PR #3 — Credential and media URL hardening:** tab-scoped GitHub token handling and HTTP(S)/IPv4/IPv6 URL validation (including backup import/export and IPTV M3U parsing).
- **PR #4 — Google Drive least-privilege access & Service Worker streaming:** Google Picker with `drive.file` scope, memory-only tokens, and `public/drive-stream-sw.js` Service Worker HTTP Range streaming with bounded blob fallback cache.
- **PR #5 — Dedicated Google Picker API key:** `VITE_GOOGLE_PICKER_API_KEY` configuration separate from `firebase-applet-config.json`.
- **PR #6 and #7 — Legal pages and direct routes:** Privacy Policy, Terms of Service (covering GitHub, Drive, Cloud, Radio, Live TV, and Archive.org), and SPA route support.
- **PR #8, #9, and #10 — Navigation, destinations, and Integrations Center:** responsive navigation, Live Radio / Live TV / Archive / Integrations views, and full Source modal tabs.

### Library, playback, and discovery

- **PR #14 — Stage asset discovery:** searchable visual asset library and asset-type filters.
- **PR #15 — Phase 3C playback reliability:** safer stopped/error states, HLS cleanup and cancellation, stale-event protection, safer shuffle selection, and abort-safe on-demand stream availability probes.
- **PR #16 / Phase 4B-1 — Stage UI and Controls:** quick visualizer presets and accessible Stage controls.
- **PR #17 — Favorite and Watch Later icon consistency.**
- **PR #18 / Phase 4B-2 — Visual Experience:** media entrance transitions, loading feedback, live tuning feedback, and Watch Mode paused state, with reduced-motion support.
- **PR #19 / Phase 4B-3 — Viewing Experience:** mobile fullscreen safe areas, HUD auto-hide/reveal, touch and keyboard recovery, dynamic viewport sizing, and reduced-motion handling.
- **PR #20 / Phase 4B-4 — Visualizer Visibility Pausing:** pauses Stage visualizer RAF when the tab is hidden or scrolled out of view and resets delta timing on resume.
- **PR #21 — Stage video sound controls and layout:** compact video-volume popover, ordered top controls (**Volume → Theater → Fullscreen → Settings**), and separated bottom controls for subtitles (preserving custom `.srt`/`.vtt` priority over HLS tracks) and visualizer presets.

### Library persistence, accessibility, portability & performance (Phases 4C–4E)

- **Library reliability & URL validation:** canonical Live TV/Archive Watch Later pin deduplication, persistent header export/import status alerts, clean removal of favorite/stream entries and local `blob:` revocation, and inline validation feedback in Visual Loops.
- **Phase 4C — Accessibility & responsive QA:** shared `useModalFocusTrap` (`Escape` + `Tab` wrap + focus restore) across Stage Settings, Video Sound popover, Integrations modal, Shortcuts modal, and TopBar drawer; right-anchored mobile video popover; accessible mobile TransportBar controls (Bass, Timer, Mute, Volume); `aria-pressed` states and enlarged hit targets (`h-8`/`h-9`/`h-10`); modifier/modal-safe global shortcuts; `prefers-reduced-motion` handling for scroll, CSS utility animations, canvas, and beat pulse.
- **Phase 4D — Persistence & local media portability:** deterministic `local:`/`local-vid:` IDs, explicit `Device-local` labels, JSON v2 export/import `localPlaceholders` manifests with automatic re-link on file/folder match and in-app re-link actions in `Saved`.
- **Phase 4E — Performance optimizations:** cached `horizon` gradients (zero per-frame `CanvasGradient` allocations), visibility + `IntersectionObserver` pausing for `GifLoopPlayer` and Stage beat-pulse RAF, single-decode blurred `<img>` backdrop for portrait GIFs, synchronized portrait `backdropVideoRef` playback/seeking, `IntersectionObserver`-gated `<LazyVideoThumbnail />` cards, whole-second `timeupdate` quantization, and bounded LRU `blob:` URL caches.

## Known follow-ups and constraints

These are outstanding external checks or product limitations, not claims of broken functionality:

1. **Google Drive OAuth audience & console checks:** `VITE_GOOGLE_PICKER_API_KEY` (configured in Vercel production) and Google Picker API / Drive API playback for audio and video have been verified end-to-end by the repository owner. Google Drive OAuth sign-in is currently limited to the repository owner / configured test user until OAuth consent-screen verification and public publishing are completed; continue auditing API key referrer restrictions and Firebase App Check in the consoles ([Firebase security checklist](./FIREBASE_SECURITY_CHECKLIST.md)).
2. **Cross-device local media:** local file bytes cannot be stored inside JSON backups; exported backups preserve `localPlaceholders` so matching files or folders can be re-linked in the `Saved` tab on another device.
3. **Stream status interpretation:** an “Unavailable” browser probe can mean the provider is offline or that browser playback is blocked (for example by CORS); it is not a definitive server-side uptime check.
4. **Device-level regression coverage:** continue manual spot-checks on mobile Brave/Chrome, desktop, portrait/landscape, fullscreen, Theater, captions, and real stream playback when Stage or playback code changes.

## Working agreements

- Keep changes scoped to focused pull requests.
- Preserve existing playback and media-source behavior unless a task explicitly changes it.
- Run TypeScript checks, unit tests, and production build for code changes; report manual device checks separately from CI.
- Prefer measured performance work over speculative rewrites.
- Do not merge a PR until its preview and required checks have been reviewed.
