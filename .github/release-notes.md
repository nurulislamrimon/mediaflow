## Download

Pick the installer for your system:

| System | File |
| --- | --- |
| **Windows** 10/11 (64-bit) | `MediaFlow_<version>_x64-setup.exe` (recommended) or `MediaFlow_<version>_x64_en-US.msi` |
| **macOS** Apple Silicon (M1 and later) | `MediaFlow_<version>_aarch64.dmg` |
| **macOS** Intel | `MediaFlow_<version>_x64.dmg` |
| **Linux** Debian/Ubuntu | `MediaFlow_<version>_amd64.deb` |
| **Linux** Fedora/openSUSE | `MediaFlow-<version>-1.x86_64.rpm` |
| **Linux** any distribution | `MediaFlow_<version>_amd64.AppImage` |

yt-dlp and FFmpeg are included; nothing else to install.

### First launch on an unsigned build

These builds are not yet code-signed.

- **Windows:** if SmartScreen says "Windows protected your PC", choose **More info → Run anyway**.
- **macOS:** right-click MediaFlow in Applications and choose **Open**, then confirm. If macOS says the app "is damaged", run `xattr -cr /Applications/MediaFlow.app` in Terminal once.
- **Linux AppImage:** `chmod +x MediaFlow_*.AppImage` and run it.

Only download media you have the right to save. MediaFlow does not bypass DRM or access restrictions.
