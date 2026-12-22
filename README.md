# MediaFlow

A calm, lightweight desktop app for downloading video and audio. Paste a link, pick a quality and format, and MediaFlow handles the queue.

Built with Tauri 2 (Rust), React and TypeScript. Downloads are powered by [yt-dlp](https://github.com/yt-dlp/yt-dlp) and [FFmpeg](https://ffmpeg.org), which ship inside the installer.

## Download

Get the latest installer from **[Releases](https://github.com/nurulislamrimon/mediaflow/releases/latest)**:

| System | File |
| --- | --- |
| Windows 10/11 (64-bit) | `…_x64-setup.exe` or `…_x64_en-US.msi` |
| macOS Apple Silicon | `…_aarch64.dmg` |
| macOS Intel | `…_x64.dmg` |
| Linux | `…_amd64.deb`, `….x86_64.rpm` or `…_amd64.AppImage` |

The builds aren't code-signed yet. The release notes explain how to open them the first time on each OS.

## Features

- Analyzes a link and offers only the qualities and formats the source actually has (Best, 1080p, 720p, 480p, 360p; MP4, MKV, WebM; MP3, M4A, WAV).
- Marks each format as original, remuxed (no quality loss) or converted, with exact or estimated sizes when the source reports them.
- Download queue with a concurrency limit, drag-and-drop ordering, pause, resume, cancel and retry. Paused and interrupted downloads continue from where they stopped, even after a restart.
- Searchable history with date, source and status filters, sorting, and detection of moved or deleted files.
- Subtitles, embedded metadata and cover art, custom file names and folders.
- Settings for theme (light, dark or system), launch on startup, tray behaviour, notifications, optional clipboard link detection, speed limit, timeouts, retries and proxy.
- System tray (open, pause all, resume all, quit), desktop notifications and keyboard shortcuts (Ctrl/Cmd+N, Ctrl/Cmd+, , Ctrl/Cmd+F, Ctrl/Cmd+Q).

MediaFlow respects copyright and access controls. It does not bypass DRM, log in on your behalf, or download private content.

## Development

Requirements:

- Node.js ≥ 22.12 (`.node-version` pins the version for fnm/nvm)
- Rust stable and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your OS

```bash
npm install
npm run fetch-binaries   # downloads yt-dlp + FFmpeg for your machine into src-tauri/binaries (checksum-verified)
npm run tauri dev        # run the desktop app
```

| Command | What it does |
| --- | --- |
| `npm run tauri dev` | Desktop app with hot reload |
| `npm run tauri build` | Installers for the current OS in `src-tauri/target/release/bundle` |
| `npm run dev` | UI only, in a browser, against mock services (UI work only, can't download) |
| `npm run typecheck` / `npm run lint` | Strict TypeScript, oxlint |
| `npm test` | Frontend unit, component and journey tests (Vitest) |
| `npm run test:rust` | Backend unit tests |
| `npm run check` | All frontend checks plus a production build |

## Releasing

1. Bump `version` in `package.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`.
2. Commit, then tag and push: `git tag v0.2.0 && git push origin v0.2.0`.
3. The **Release** workflow builds Windows, Linux and both macOS installers in parallel, uploads them to a draft release, and publishes it once every build succeeds.

To sign builds later, add the Tauri signing secrets (Windows certificate, Apple Developer ID and notarization credentials) to the repository and pass them to `tauri-action`.

## Documentation

- [Architecture](docs/ARCHITECTURE.md): layers, service contracts, events, persistence
- [Third-party notices](THIRD_PARTY_NOTICES.md)

## License

MIT. See [LICENSE](LICENSE). Bundled yt-dlp is public domain; bundled FFmpeg is GPL. Details are in the third-party notices.
