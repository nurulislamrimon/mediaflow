# MediaFlow

A calm, lightweight desktop app for downloading video and audio. Paste a link, pick a quality and format, and MediaFlow handles the queue.

Built with Tauri 2 (Rust), React and TypeScript. Downloads are powered by [yt-dlp](https://github.com/yt-dlp/yt-dlp) and [FFmpeg](https://ffmpeg.org), which ship inside the installer.

## Install

1. Open the **[latest release](https://github.com/nurulislamrimon/mediaflow/releases/latest)** on GitHub.
2. Scroll down to **Assets** and download the file for your system (see below).
3. Follow the steps for your OS.

yt-dlp and FFmpeg come inside the installer, so there is nothing else to install. The builds aren't code-signed yet, so your OS shows a warning the first time; the steps below cover it.

### Windows 10/11 (64-bit)

1. Download `MediaFlow_<version>_x64-setup.exe`.
2. Double-click it. If SmartScreen says **"Windows protected your PC"**, click **More info → Run anyway**.
3. Finish the installer (no admin rights needed), then open **MediaFlow** from the Start menu.

Prefer MSI (e.g. for managed PCs)? Use `MediaFlow_<version>_x64_en-US.msi` instead.
To uninstall: **Settings → Apps → Installed apps → MediaFlow → Uninstall**.

### macOS

1. Download the DMG for your Mac:
   - Apple Silicon (M1 or later): `MediaFlow_<version>_aarch64.dmg`
   - Intel: `MediaFlow_<version>_x64.dmg`

   Not sure? Apple menu → **About This Mac**: "Chip: Apple M…" means Apple Silicon.
2. Open the DMG and drag **MediaFlow** into **Applications**.
3. In Applications, **right-click MediaFlow → Open**, then click **Open** in the dialog. (Double-clicking the first time is blocked because the app isn't notarized.)
4. If macOS says the app **"is damaged and can't be opened"**, run this once in Terminal, then open it again:

   ```bash
   xattr -cr /Applications/MediaFlow.app
   ```

To uninstall: drag MediaFlow from Applications to the Trash.

### Linux (64-bit)

**Debian / Ubuntu / Mint** — download `MediaFlow_<version>_amd64.deb`, then:

```bash
sudo apt install ./MediaFlow_*_amd64.deb
```

**Fedora / RHEL / openSUSE** — download `MediaFlow-<version>-1.x86_64.rpm`, then:

```bash
sudo dnf install ./MediaFlow-*.x86_64.rpm      # openSUSE: sudo zypper install ./MediaFlow-*.x86_64.rpm
```

**Any distribution (no install)** — download `MediaFlow_<version>_amd64.AppImage`, then:

```bash
chmod +x MediaFlow_*_amd64.AppImage
./MediaFlow_*_amd64.AppImage
```

After installing the .deb or .rpm, start **MediaFlow** from your app menu. To uninstall: `sudo apt remove media-flow` (Debian/Ubuntu) or `sudo dnf remove media-flow` (Fedora), or just delete the AppImage.

### Updating

Download and install the newer release the same way; your settings, queue and history are kept. **Settings → General → Check for updates** opens the releases page.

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
