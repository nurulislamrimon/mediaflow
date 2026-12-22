//! Locates and manages the bundled yt-dlp / FFmpeg binaries.
//!
//! Installers ship them as Tauri sidecars named `mediaflow-<tool>` next to the app executable
//! (prefixed so the Linux packages never clash with a distro's /usr/bin/ffmpeg). On start they
//! are copied into the app data `bin/` folder under their real names: yt-dlp finds ffmpeg and
//! ffprobe there by name, and yt-dlp can update its own copy in a user-writable place.

use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::time::Duration;

use tokio::process::Command;

use crate::error::{AppError, AppResult, ErrorCode, classify_tool_error};
use crate::models::EngineStatus;

pub const TOOLS: [&str; 3] = ["yt-dlp", "ffmpeg", "ffprobe"];

pub fn exe_name(name: &str) -> String {
    if cfg!(windows) {
        format!("{name}.exe")
    } else {
        name.to_string()
    }
}

/// A command for a bundled tool: no console window on Windows, own process group on Unix
/// so the whole tree (yt-dlp → ffmpeg) can be stopped together.
pub fn tool_command(program: &Path) -> Command {
    let mut cmd = Command::new(program);
    cmd.stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    #[cfg(windows)]
    {
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    #[cfg(unix)]
    cmd.process_group(0);
    cmd
}

/// Stops a tool and everything it spawned. yt-dlp's standalone builds run a child Python
/// process (and FFmpeg under it), so killing only the parent would leave work running.
pub fn kill_tree(pid: u32) {
    #[cfg(windows)]
    let result = {
        use std::os::windows::process::CommandExt;
        std::process::Command::new("taskkill")
            .args(["/PID", &pid.to_string(), "/T", "/F"])
            .creation_flags(0x0800_0000)
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status()
    };
    #[cfg(unix)]
    let result = std::process::Command::new("kill")
        .args(["-TERM", "--", &format!("-{pid}")])
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status();
    if let Err(e) = result {
        log::warn!("failed to stop process {pid}: {e}");
    }
}

pub struct Engine {
    pub bin_dir: PathBuf,
    pub temp_dir: PathBuf,
    pub logs_dir: PathBuf,
}

impl Engine {
    pub fn ytdlp(&self) -> PathBuf {
        self.bin_dir.join(exe_name("yt-dlp"))
    }

    pub fn ffmpeg(&self) -> PathBuf {
        self.bin_dir.join(exe_name("ffmpeg"))
    }

    /// Copies bundled tools into `bin_dir` when missing or when the app shipped a different build.
    pub fn prepare(&self) -> AppResult<()> {
        std::fs::create_dir_all(&self.bin_dir)?;
        std::fs::create_dir_all(&self.temp_dir)?;
        let Some(bundle_dir) = std::env::current_exe()
            .ok()
            .and_then(|p| p.parent().map(Path::to_path_buf))
        else {
            return Ok(());
        };
        for tool in TOOLS {
            let src = bundle_dir.join(exe_name(&format!("mediaflow-{tool}")));
            let Ok(meta) = std::fs::metadata(&src) else {
                log::warn!("bundled {tool} not found at {}", src.display());
                continue;
            };
            let dst = self.bin_dir.join(exe_name(tool));
            let marker = self.bin_dir.join(format!(".{tool}.bundled"));
            let bundled_id = meta.len().to_string();
            let current = std::fs::read_to_string(&marker).unwrap_or_default();
            if dst.exists() && current == bundled_id {
                continue;
            }
            // Write to a temp name first so a crash never leaves a half-copied binary in place.
            let partial = dst.with_extension("partial");
            std::fs::copy(&src, &partial)?;
            std::fs::rename(&partial, &dst)?;
            std::fs::write(&marker, bundled_id)?;
            #[cfg(target_os = "macos")]
            let _ = std::process::Command::new("xattr")
                .args(["-d", "com.apple.quarantine"])
                .arg(&dst)
                .status();
            log::info!("installed {tool} to {}", dst.display());
        }
        Ok(())
    }

    async fn first_line(&self, program: &Path, args: &[&str]) -> Option<String> {
        if !program.exists() {
            return None;
        }
        let output = tokio::time::timeout(
            Duration::from_secs(30),
            tool_command(program).args(args).output(),
        )
        .await
        .ok()?
        .ok()?;
        String::from_utf8_lossy(&output.stdout)
            .lines()
            .next()
            .map(|l| l.trim().to_string())
    }

    pub async fn status(&self) -> EngineStatus {
        let yt = self.first_line(&self.ytdlp(), &["--version"]).await;
        // "ffmpeg version 7.1-…-static Copyright …" -> "7.1-…-static"
        let ff = self
            .first_line(&self.ffmpeg(), &["-version"])
            .await
            .and_then(|l| l.split_whitespace().nth(2).map(str::to_string));
        let ready = yt.is_some() && ff.is_some();
        let error = match (&yt, &ff) {
            (None, _) => Some("yt-dlp is missing. Reinstall MediaFlow to restore it.".to_string()),
            (_, None) => Some("FFmpeg is missing. Reinstall MediaFlow to restore it.".to_string()),
            _ => None,
        };
        EngineStatus {
            state: if ready { "ready" } else { "unavailable" },
            label: match &yt {
                Some(v) if ready => format!("yt-dlp {v}"),
                _ => "Engine unavailable".into(),
            },
            mode: "native",
            yt_dlp_version: yt,
            ffmpeg_version: ff,
            bin_dir: Some(self.bin_dir.display().to_string()),
            temp_dir: Some(self.temp_dir.display().to_string()),
            logs_dir: Some(self.logs_dir.display().to_string()),
            error,
        }
    }

    pub fn ensure_ready(&self) -> AppResult<()> {
        if self.ytdlp().exists() && self.ffmpeg().exists() {
            Ok(())
        } else {
            Err(AppError::new(
                ErrorCode::EngineMissing,
                "The download engine isn’t installed.",
            ))
        }
    }

    /// Self-updates the working copy of yt-dlp to the latest stable release.
    pub async fn update_ytdlp(&self) -> AppResult<()> {
        self.ensure_ready()?;
        let output = tokio::time::timeout(
            Duration::from_secs(180),
            tool_command(&self.ytdlp())
                .args(["--update-to", "stable"])
                .output(),
        )
        .await
        .map_err(|_| AppError::new(ErrorCode::Network, "Updating yt-dlp timed out."))??;
        if output.status.success() {
            Ok(())
        } else {
            Err(classify_tool_error(&String::from_utf8_lossy(
                &output.stderr,
            )))
        }
    }

    /// Removes leftover temp folders except those in `keep`; returns bytes freed.
    pub fn clear_temp(&self, keep: &[String]) -> u64 {
        let Ok(entries) = std::fs::read_dir(&self.temp_dir) else {
            return 0;
        };
        let mut freed = 0;
        for entry in entries.flatten() {
            if keep.iter().any(|k| entry.file_name() == k.as_str()) {
                continue;
            }
            let size = dir_size(&entry.path());
            let removed = if entry.path().is_dir() {
                std::fs::remove_dir_all(entry.path())
            } else {
                std::fs::remove_file(entry.path())
            };
            if removed.is_ok() {
                freed += size;
            }
        }
        freed
    }
}

fn dir_size(path: &Path) -> u64 {
    if path.is_file() {
        return std::fs::metadata(path).map(|m| m.len()).unwrap_or(0);
    }
    std::fs::read_dir(path)
        .map(|rd| rd.flatten().map(|e| dir_size(&e.path())).sum())
        .unwrap_or(0)
}
