# KAGEDECK

> **NO CAP. JUST CARRY.**

A dark gaming background music player, cinema stage, and audio-reactive visualizer built for desktop second monitors, tablets, and mobile.

## Features

- **My Media & Cloud**: Stream audio and looping visuals from **GitHub** repos, **Google Drive** (via Google Picker), **Dropbox / R2 / S3** links, **local folders**, or drag-and-drop files.
- **Live Radio**: Built-in **PH**, **Focus / Lo-Fi**, and **Rain / Sleep** stations, plus custom `.mp3`, `.aac`, `.ogg`, `.m3u`, `.pls`, or `.m3u8` URLs.
- **Live TV & Public-Domain Cinema**: Legal HLS **Live TV** (`Anime`, `Docs`, `Movies`, `PH`, `News`, `Music`) and searchable **Archive.org MP4** titles with Watch Mode, timeline scrubbing, and `CC` / `.srt` / `.vtt` subtitle support.
- **Bands & Music Archive**: Search **Archive.org** (`Live Concerts`, `Electronic & Lo-Fi`, `Free Music Archive`, `Vintage Jazz`) and load sorted MP3 tracklists straight into your queue.
- **Stage & Audio Polish**: Real-time Web Audio visualizers (`Horizon`, `Orbital`, `Grid`, `Particles`, `Clean`), color grading with beat pulse, YouTube-style auto-hiding Stage controls across Standard/Theater/Fullscreen, bass boost, shuffle/loop, favorites, and sleep timer.

## Quick Start

```bash
npm install
npm run dev
```

Verify types, run unit tests, and build for production:

```bash
npm run typecheck
npx tsx --test tests/audio-engine.test.ts tests/error-boundary.test.ts tests/security-validation.test.ts tests/tv-and-movies.test.ts
npm run build
```

## Adding Media

- **In the app**: Open **Integrations** (top bar) or **Add Sources** (Library) to connect cloud sources or browse live streams and archives.
- **Local repo folders**: Drop files into `media/audio/` (`.mp3`, `.wav`, `.ogg`, `.flac`, `.m4a`, `.aac`, `.opus`, `.weba`) or `media/video/` (`.mp4`, `.webm`, `.mov`, `.m4v`, `.gif`) for automatic discovery.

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

KageDeck uses the **Google Picker API** with the least-privilege `drive.file` scope (tokens stay in memory only):

1. Enable **Google Drive API** and **Google Picker API** in your Google Cloud project and declare `https://www.googleapis.com/auth/drive.file` under OAuth Data Access.
2. Keep your OAuth web client authorized for your deployed origins and Firebase Auth handler.
3. Create a dedicated browser API key restricted to **Google Picker API**, **Google Drive API**, your app origins (e.g. `https://kagedeck.vercel.app/*`), and `https://docs.google.com/*`.
4. Set `VITE_GOOGLE_PICKER_API_KEY` in your deployment environment variables and redeploy (`messagingSenderId` is passed as the Picker App ID).

</details>

## Roadmap

See [docs/ROADMAP.md](docs/ROADMAP.md) for active work and upcoming milestones.
