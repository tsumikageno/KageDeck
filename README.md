# KageDeck

A dark gaming background music player and looping video visualizer designed for desktop second-monitor setups and mobile viewing. Stream audio and looping video files directly from any GitHub repository or drop them straight into the repository's local media folders.

## Features

- **GitHub Repository Streaming**: Connect any public or private GitHub repository (`owner/repo`, branch, or subfolder URL) to scan and stream audio tracks and looping MP4/WebM videos via `raw.githubusercontent.com`.
- **Direct Directory Uploads**: Drop audio and video loop files directly into `media/audio/` and `media/video/` to have them bundled and listed automatically.
- **Looping Video & GIF Stage**: Play `.mp4`, `.webm`, `.mov`, or animated `.gif` loops continuously behind the visualizer with adjustable loop speed (`0.5×` – `1.25×`) and Theater fullscreen mode.
- **Audio-Reactive Visualizers**: Real-time Web Audio API FFT analysis powering four visualizer modes (`Horizon`, `Orbital`, `Grid`, `Particles`) plus a `Clean` video-only mode, adjustable overlay opacity, and a `30 FPS` eco cap.
- **Adaptive Mobile & Web Video Stage**: `Auto / Mobile / Web` toggle that detects vertical phone videos vs. widescreen clips and automatically adapts both the stage framing (`9:16` or `16:9`) and visualizer canvas proportions, with tap-to-hide controls.
- **Playback Controls & Multi-Source Support**: Supports Google Drive, Local Folder sync, Internet Radio / HLS streams, Dropbox / Cloudflare R2 / S3 links, drag-and-drop local files, favorites, shuffle/loop modes, bass boost, and a sleep timer.

## Uploading Media Directly to the Directory

Place your files inside the `media/` folders at the project root:

```text
media/
├── audio/   # .mp3, .wav, .ogg, .flac, .m4a, .aac, .opus, .weba
└── video/   # .mp4, .webm, .mov, .m4v, .gif
```

Files added here are automatically discovered in the player queue and visual loop selector when running locally or deploying to GitHub/Vite.

## Connecting a GitHub Repository

1. Click **Connect GitHub** in the top bar (or use the quick input in the Library panel).
2. Enter `username/repo` or paste a GitHub repository/folder URL such as `https://github.com/username/repo/tree/main/music`.
3. Optionally specify a branch, subfolder, or a personal access token (kept in session storage for the current browser tab only; re-enter it in a new session) for private repositories.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `Space` | Play or pause current track |
| `N` / `→` | Next track |
| `P` / `←` | Previous track |
| `T` | Toggle Theater mode (wide stage) |
| `F` | Toggle Fullscreen stage |
| `M` | Mute or unmute |
| `S` | Toggle shuffle |
| `L` | Cycle loop mode (`All` / `One` / `Off`) |
| `B` | Toggle bass boost |

## Local Development

```bash
npm install
npm run dev
```

To create a production build:

```bash
npm run build
```
