# KageDeck

A dark gaming background music player, cinema stage, and looping video visualizer designed for desktop second-monitor setups and mobile viewing. Stream your own audio and looping video files from GitHub, Google Drive, cloud storage, or local folders—or tune into free live radio, HLS Live TV, public-domain movies, documentaries, and live band concerts from Archive.org.

## Features

- **Spacious Media & Stream Sources Studio**: Organized two-column source picker separating **My Media & Cloud** (`GitHub`, `Google Drive`, `Local Folder`, `Dropbox / R2 / S3`, `Files & URL`) from **Free Streams & Archives** (`Radio Live`, `Live TV & Movies`, `Bands & Music`).
- **Live Radio, PH Stations, Rain & Sleep/Spa Streams**: Built-in presets across **PH** (Monster RX 93.1 Manila, 90s Pinoy Alternative, Pinoy Rap, Love Radio, Clubmix PH), **English / Focus** (Nightride FM, Nightwave Plaza, Radio Paradise, KEXP, NTS Radio, SomaFM, and more), and **Rain / Sleep & Spa** (Nature Radio Rain/Sleep, Ambient Sleeping Pill, Positively Calm/Stress Relief/Max Richter), plus support for custom `.mp3`, `.aac`, `.ogg`, `.m3u`, `.pls`, or `.m3u8` URLs.
- **Live TV, Documentaries, Anime & Public-Domain Movies**:
  - Watch CORS-friendly HLS `.m3u8` **Live TV** channels organized by **Anime** (`RetroCrush`, `Naruto TV`), **Docs** (`Documentary+`, `CNA Originals`, `Get.factual`, `NASA+`), **Movies** (`Grjngo`, `Filmdom`, `Charge!`, `Popcornflix`), **PH** (`ABS-CBN News`, `GMA Integrated News`, `Kapuso Stream`), **News**, and **Music & Chill**.
  - Search and watch legal **Archive.org MP4** titles across **All Classics**, **PD Anime & Open Animation** (pioneer 1917 public-domain shorts & Blender Foundation CC open movies), **Documentaries**, **Sci-Fi & Horror**, **Classic Cartoons**, **Comedy**, and **Action & Noir**.
  - Selecting a Live TV channel or Archive movie switches the Stage into **Cinema Watch Mode**—automatically pausing background music, unmuting Stage audio with its own volume slider, and adding timeline scrubbing for MP4 movies.
- **Subtitles & Closed Captions (`CC` + `.SRT`/`.VTT`)**: Toggle built-in WebVTT / CEA-608/708 closed captions on supported Live TV channels or load local `.srt` / `.vtt` subtitle files directly onto any Stage video.
- **Bands & Live Concert / Creative Commons Music Archive**: Search Archive.org across **Live Concerts & Bands** (`etree` taper-friendly live shows), **Electronic & Lo-Fi** (`netlabels`), **Free Music Archive**, and **Vintage Jazz & Classics**, then load sorted MP3 tracklists straight into your queue with full WebAudio EQ, Bass Boost, and real-time visualizers.
- **GitHub, Google Drive, Cloud & Local Sync**:
  - **GitHub Repositories**: Connect public or private repos (`owner/repo`, branch, or subfolder URL) to stream audio and video loops via `raw.githubusercontent.com`.
  - **Google Drive Picker**: Uses the privacy-friendly `drive.file` scope so KageDeck only accesses files you explicitly pick, keeping OAuth access tokens in memory only.
  - **Dropbox / Cloudflare R2 / Amazon S3**: Paste shared Dropbox links or public R2/S3 file or bucket URLs.
  - **Local Folder & Drag-and-Drop**: Sync any local directory or drop `.mp3`, `.wav`, `.ogg`, `.flac`, `.m4a`, `.mp4`, `.webm`, `.mov`, or `.gif` files straight into the browser (local video loops persist via IndexedDB).
- **Stage Visualizers & Color Grading**:
  - Real-time Web Audio FFT visualizers (`Horizon`, `Orbital`, `Grid`, `Particles`, or `Clean` video-only) with adjustable overlay opacity and a `30 FPS` eco cap.
  - Stage color filters (`Kage Rose`, `Sakura Soft`, `Midnight Noir`, `Cinema Matte`, `Raw`) with adjustable intensity and beat-reactive pulse.
  - **Adaptive Mobile & Web Framing**: `Auto / Mobile / Web` stage framing (`9:16` or `16:9`), adjustable loop speed (`0.5×` – `1.25×`), Theater mode, Fullscreen mode, tap-to-hide mobile controls, favorites, shuffle/loop modes (`All` / `One` / `Off`), warm Bass Boost, and a Sleep Timer (`30` / `60` / `90` min).

## Project Roadmap

See [docs/ROADMAP.md](docs/ROADMAP.md) for completed milestones, active work, known follow-ups, and suggested next phases.

## Uploading Media Directly to the Directory

Place your files inside the `media/` folders at the project root:

```text
media/
├── audio/   # .mp3, .wav, .ogg, .flac, .m4a, .aac, .opus, .weba
└── video/   # .mp4, .webm, .mov, .m4v, .gif
```

Files added here are automatically discovered in the player queue and visual loop selector when running locally or deploying to GitHub/Vite.

## Connecting Media & Stream Sources

1. Click **Add Sources** in the top bar.
2. Pick a source from the left sidebar (`GitHub`, `Google Drive`, `Local Folder`, `Dropbox / R2 / S3`, `Files & URL`, `Radio Live`, `Live TV & Movies`, or `Bands & Music`).
3. For GitHub repositories, enter `username/repo` or a folder URL such as `https://github.com/username/repo/tree/main/music` (any optional personal access token is kept in `sessionStorage` for the current tab only).

## Google Drive Integration Setup

KageDeck uses Google's **Google Picker API** and the non-sensitive `drive.file` OAuth scope. Users explicitly choose individual media files; KageDeck does not scan or request blanket access to the user's Drive.

Before using this integration in a Google Cloud project:

1. Enable both the **Google Drive API** and **Google Picker API**.
2. In Google Auth Platform → Data Access, declare `https://www.googleapis.com/auth/drive.file` and remove the old `drive.readonly` scope if it is no longer used by another app in this project.
3. Keep the OAuth web client authorized for the deployed KageDeck origins and Firebase Auth handler.
4. Create a **separate browser API key** for Google Picker; do not narrow or replace the existing Firebase/Gemini key. Restrict the new key to the **Google Picker API** and **Google Drive API**.
5. Set website/referrer restrictions on the Picker key to include each actual KageDeck app origin (for example, `https://kagedeck.vercel.app/*`) and `https://docs.google.com/*`, which hosts the Picker iframe.
6. Add the key to the deployment environment as `VITE_GOOGLE_PICKER_API_KEY` and redeploy. For Vercel, add it under Project → Settings → Environment Variables for the environments you use (Production and Preview as needed).
7. Re-authorize Google Drive in KageDeck after deploying the scope change. For a clean removal of an earlier broad grant, users may also need to remove KageDeck's existing Google Account access and sign in again.

The Picker key is browser-visible, not a server secret; protect it with website and API restrictions. KageDeck passes the Google Cloud project number from `messagingSenderId` separately as the Picker App ID.

The integration keeps the Google access token in memory only. It is not persisted in local or session storage.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `Space` | Play or pause current track |
| `N` / `→` | Skip to next track in queue |
| `P` / `←` | Return to previous track |
| `T` | Toggle Theater mode (wide stage) |
| `F` | Toggle Fullscreen stage |
| `M` | Mute or unmute audio |
| `S` | Toggle shuffle playback |
| `L` | Cycle loop mode (`All` / `One` / `Off`) |
| `B` | Toggle warm bass boost |

## Local Development & Verification

```bash
npm install
npm run dev
```

Typecheck, run unit tests, or create a production build:

```bash
npm run typecheck
npx tsx --test tests/audio-engine.test.ts tests/error-boundary.test.ts tests/security-validation.test.ts tests/tv-and-movies.test.ts
npm run build
```
