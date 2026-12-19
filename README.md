# NOOK

> **NO CAP. JUST CARRY.**

A cozy, installable browser-based personal media lounge for music, live radio, TV, cinema, and immersive visual experiences—built for desktop, tablets, and mobile.

## Features

- **My Media & Cloud**: Stream audio and looping visuals from **GitHub** repos, **Google Drive** (via Google Picker), **Dropbox / R2 / S3** links, **local folders**, or drag-and-drop files.
- **Live Radio**: Built-in **PH**, **Focus / Lo-Fi**, and **Rain / Sleep** stations, plus custom `.mp3`, `.aac`, `.ogg`, `.m3u`, `.pls`, or `.m3u8` URLs.
- **Live TV & Public-Domain Cinema**: Legal HLS **Live TV** (`Anime`, `Docs`, `Movies`, `PH`, `News`, `Music`) and searchable **Archive.org MP4** titles with Watch Mode, timeline scrubbing, and `CC` / `.srt` / `.vtt` subtitle support.
- **Bands & Music Archive**: Search **Archive.org** (`Live Concerts`, `Electronic & Lo-Fi`, `Free Music Archive`, `Vintage Jazz`) and load sorted MP3 tracklists straight into your queue.
- **Stage & Audio Polish**: Real-time Web Audio visualizers (`Horizon`, `Orbital`, `Grid`, `Particles`, `Clean`), color grading with beat pulse, auto-hiding Stage controls across Standard/Theater/Fullscreen, bass boost, shuffle/loop, favorites, and sleep timer.
- **Browse Home**: A friendly Stage home with responsive phone rails, tablet/desktop grids, Continue Watching, Live TV, Archive, Featured Radio, Music, a unified local search rail, and logo/poster fallbacks.
- **Personalized Recommendations**: Browse ordering learns from recent and frequent playback locally, favors familiar categories, and temporarily skips streams that recently failed.
- **Mini Player & Loading Shells**: Return to Browse without losing playback through the lower-right mini player, while lazy pages use reusable nook-style loading layouts instead of blank screens.
- **Ambient Scenes & Visual Loops**: A dedicated visual library for atmospheric scenes and looping backgrounds.
- **Installable PWA**: Install Nook on supported desktop and mobile browsers for an app-like experience.
- **Offline Support**: The app shell is cached for offline reopening, and supported built-in media can be explicitly downloaded and managed from the library.

## Offline Support

Nook combines automatic app-shell caching with user-controlled downloads for supported built-in media.

- The app shell can reopen when offline after it has been cached successfully.
- Built-in audio tracks, visual loops, and configured Ambient Scenes can be explicitly downloaded for offline playback.
- The Library's **Offline Downloads** manager lists saved items, shows storage usage, and lets you remove cached copies.
- Explicitly downloaded media is protected from routine playback-cache eviction.

**Offline limitations:** Offline availability depends on what has already been cached or explicitly downloaded. Google Drive, GitHub-connected media, remote URLs, radio, live TV, Archive.org browsing, and other network-backed services still require an internet connection. Device-local folder files and temporary user-uploaded blobs are not included in the built-in download manager.

## Quick Start

```bash
npm install
npm run dev
```

Verify types, run unit tests, and build for production:

```bash
npm run typecheck
npm test
npm run build
```

## Adding Media

- **In the app**: Open **Integrations** (top bar) or **All Sources** (Library) to connect cloud sources or browse live streams and archives.
- **Local repo folders**: Drop files into `media/audio/` (`.mp3`, `.wav`, `.ogg`, `.flac`, `.m4a`, `.aac`, `.opus`, `.weba`) or `media/video/` (`.mp4`, `.webm`, `.mov`, `.m4v`, `.gif`) for automatic discovery.

## Browse Home

Open **Stage** to start at the Browse home. Cards are keyboard accessible and adapt between horizontal phone rails and tablet/desktop grids. The search field appears in the player header and returns a unified rail across the loaded TV catalog, Featured Radio, loaded music, and saved media. Use the detailed TV, Radio, Archive, and Library destinations for deeper filters and remote discovery.

Browse recommendations are local-only. Nook records bounded playback activity in the browser, using recency, play frequency, and category affinity to order cards. A stream that fails is temporarily omitted and radio playback tries the next recommended station. Clearing local Nook data also clears this activity history.

See [docs/BROWSE_HOME.md](docs/BROWSE_HOME.md) for the component and data-flow notes.

## English IPTV Catalog

The Live TV IPTV filter includes a generated English-language catalog from the
[iptv-org API](https://iptv-org.github.io/api/). GitHub Actions refreshes
[`public/nook-english.json`](public/nook-english.json) every Sunday at 04:00 UTC
and can also be started manually from the Actions tab. The generator keeps one
stream for each channel with an English feed, includes an available logo and
country, and lets you filter the catalog by country. Country coverage follows
the available English feeds rather than a fixed list of English-speaking countries.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `Space` | Play / pause current track |
| `N` / `→` | Next track |
| `P` / `←` | Previous track |
| `T` | Toggle Theater mode |
| `F` | Toggle Fullscreen stage |
| `M` | Mute / unmute audio |
| `S` | Toggle shuffle |
| `L` | Cycle loop (`All` / `One` / `Off`) |
| `B` | Toggle Bass Boost |

<details>
<summary><strong>Google Drive Picker Setup (for self-hosting)</strong></summary>

Nook uses the **Google Picker API** with the least-privilege `drive.file` scope (tokens stay in memory only, with progressive Service Worker HTTP Range streaming via `public/drive-stream-sw.js` and automatic blob fallback):

1. Enable **Google Drive API** and **Google Picker API** in your Google Cloud project and declare `https://www.googleapis.com/auth/drive.file` under OAuth Data Access.
2. Keep your OAuth web client authorized for your deployed origins and Firebase Auth handler.
3. Create a dedicated browser API key restricted to **Google Picker API**, **Google Drive API**, your app origins (e.g. `https://kagedeck.vercel.app/*`), and `https://docs.google.com/*`.
4. Set `VITE_GOOGLE_PICKER_API_KEY` in your deployment environment variables and redeploy (`messagingSenderId` is passed as the Picker App ID).

</details>

## Roadmap

See [docs/ROADMAP.md](docs/ROADMAP.md) for active work and upcoming milestones.
