# Third-party software bundled with MediaFlow

MediaFlow installers include these programs as separate executables. MediaFlow runs them as
child processes and does not link against them.

| Program | License | Source |
| --- | --- | --- |
| yt-dlp | The Unlicense (public domain) | https://github.com/yt-dlp/yt-dlp |
| FFmpeg / ffprobe (Windows, Linux builds by yt-dlp/FFmpeg-Builds) | GPL-3.0-or-later | https://github.com/yt-dlp/FFmpeg-Builds, https://ffmpeg.org |
| FFmpeg / ffprobe (macOS builds by Martin Riedl) | GPL-3.0-or-later | https://ffmpeg.martin-riedl.de, https://ffmpeg.org |

The complete corresponding source code for the bundled FFmpeg builds is available from the
projects linked above. FFmpeg is a trademark of Fabrice Bellard.

The application itself uses these libraries: Tauri (MIT/Apache-2.0), React (MIT),
Zustand (MIT), React Router (MIT), Lucide (ISC), Tailwind CSS (MIT), Inter (SIL OFL 1.1),
SQLite via rusqlite (public domain / MIT) and Tokio (MIT).
