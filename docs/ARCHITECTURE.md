# Architecture

```
┌──────────────── React (WebView) ────────────────┐      ┌────────────── Rust (Tauri) ──────────────┐
│ pages / components  ── presentation only        │      │ commands.rs   command surface            │
│ stores (Zustand)    ── app state, call services │ IPC  │ downloads.rs  queue + yt-dlp processes   │
│ features/*          ── pure logic (tested)      │◄────►│ analysis.rs   yt-dlp -J → MediaInfo      │
│ services/types.ts   ── contracts                │event │ engine.rs     bundled tools, versions    │
│ services/tauri      ── invoke + listen          │      │ db.rs         SQLite + migrations        │
│ services/mock       ── tests / browser dev      │      │ settings.rs   validated settings         │
└─────────────────────────────────────────────────┘      └──────────────────────────────────────────┘
```

## Frontend

- **Pages** (`src/pages`) compose components and read stores; they hold no business rules.
- **Stores** (`src/stores`) hold state and call services. `download.store` mirrors backend tasks and applies events.
- **Features** (`src/features`) are pure, unit-tested logic:
  - `buildDownloadOptions` turns real source formats into the options shown. Nothing is offered that the source can't produce, and fixed MP3 bitrates never exceed the source bitrate.
  - `selection` snaps the user's choice to available options and builds the `DownloadRequest`.
  - `transitions` is the single table of which actions each status allows.
  - `filterHistory` covers search, filters and sorting.
- **Services** (`src/services/types.ts`) are the only contract with the backend. `services/index.ts` uses the Tauri implementation inside the app and the in-memory mock otherwise (tests, `npm run dev`).

## Backend

| Module | Responsibility |
| --- | --- |
| `engine.rs` | Installers ship `mediaflow-yt-dlp`, `mediaflow-ffmpeg` and `mediaflow-ffprobe` as sidecars. On start they're copied to `<app data>/bin` under their real names, so yt-dlp finds FFmpeg and can self-update. It also runs version checks and `yt-dlp --update-to stable`. |
| `analysis.rs` | `yt-dlp --dump-single-json --no-playlist`, normalised to `MediaInfo`. Playlists and DRM formats are rejected. |
| `downloads.rs` | The queue. It starts queued tasks by `position` up to `maxConcurrentDownloads`. Each task is one yt-dlp process writing partial files to `<app data>/tmp/<task id>`, so pause/resume continues them and cancel deletes them. Progress comes from `--progress-template`, and the final path from `--print after_move:`. Stopping kills the whole process tree (yt-dlp → Python → FFmpeg). |
| `db.rs` | SQLite at `<app data>/mediaflow.db`. Ordered migrations are tracked with `PRAGMA user_version`. |
| `settings.rs` | Settings with serde defaults: new fields don't break old databases, and every update is validated again in Rust. |
| `lib.rs` | Plugins, tray, close-to-tray, single instance, and stopping downloads on exit. |

Files are only opened or revealed through commands that look up a known download by id, so the WebView never gets arbitrary filesystem access.

## Contracts

### Commands

| Command | Args | Returns |
| --- | --- | --- |
| `analyze_url` | `url` | `MediaInfo` |
| `list_downloads` | | `DownloadTask[]` |
| `create_download` | `request: DownloadRequest, priority` | `DownloadTask` |
| `pause_download` / `resume_download` / `cancel_download` / `retry_download` | `id` | |
| `remove_download` | `id, deleteFile` | |
| `pause_all` / `resume_all` | | |
| `reorder_downloads` | `ids` | |
| `get_settings` / `update_settings(patch)` / `reset_settings` | | `Settings` |
| `open_download_file` / `reveal_download_file` | `id` | |
| `open_app_directory` | `dir: downloads \| temp \| logs` | |
| `engine_status` / `update_engine` | | `EngineStatus` |
| `clear_cache` | | bytes freed |
| `open_releases_page`, `quit_app` | | |

Errors are always `{ code, message, detail }`. The codes are listed in `src/types/errors.ts` and `src-tauri/src/error.rs`.

### Events

`downloads://event`, with payload `{ type: "updated", task }` or `{ type: "removed", id }`. Progress events are throttled to 4 per second per task; SQLite is written on every status change and every 2 seconds while downloading.

### Status transitions

```
queued ──start──► downloading ──ok──► completed
  │ ▲                 │  │
pause resume       pause  fail ──► failed ──retry──► queued
  ▼ │                 ▼
paused ◄──────────────┘            cancel (queued/paused/downloading) ──► cancelled ──retry──► queued
```

Downloads cut off by quitting or a crash are re-queued on the next start and continue from their partial files.
