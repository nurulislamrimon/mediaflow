//! Download queue and execution.
//!
//! Every task lives in memory (for fast progress updates) and in SQLite (so the queue and
//! history survive restarts). Each running task is one yt-dlp process; progress comes from a
//! machine-readable `--progress-template` on stdout. Changes are pushed to the UI as
//! `downloads://event` events.

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, RwLock};
use std::time::{Duration, Instant};

use tokio::io::{AsyncBufReadExt, AsyncReadExt, BufReader};

use crate::analysis::{network_args, validate_url};
use crate::db::Db;
use crate::engine::{Engine, kill_tree, tool_command};
use crate::error::{AppError, AppResult, ErrorCode, classify_tool_error, tail};
use crate::models::*;
use crate::settings::{Overwrite, Settings};

pub const EVENT: &str = "downloads://event";

const PROGRESS_PREFIX: &str = "MFP|";
const FILE_PREFIX: &str = "MFFILE ";
const PROGRESS_TEMPLATE: &str = "download:MFP|%(info.format_id)s|%(info.vcodec)s|%(progress.downloaded_bytes)s|%(progress.total_bytes)s|%(progress.total_bytes_estimate)s|%(progress.speed)s|%(progress.eta)s";

const EMIT_EVERY: Duration = Duration::from_millis(250);
const PERSIST_EVERY: Duration = Duration::from_secs(2);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum StopReason {
    Pause,
    Cancel,
    Shutdown,
}

#[derive(Default)]
struct Running {
    pid: Option<u32>,
    stop: Option<StopReason>,
}

#[derive(Default)]
struct State {
    tasks: HashMap<String, DownloadTask>,
    running: HashMap<String, Running>,
}

pub type Emit = Box<dyn Fn(DownloadEvent) + Send + Sync>;

pub struct DownloadManager {
    db: Arc<Db>,
    engine: Arc<Engine>,
    settings: Arc<RwLock<Settings>>,
    emit: Emit,
    state: Mutex<State>,
}

fn not_allowed(action: &str, status: DownloadStatus) -> AppError {
    AppError::unknown(format!(
        "Can’t {action} a download that is {}.",
        status.as_str()
    ))
}

impl DownloadManager {
    pub fn new(
        db: Arc<Db>,
        engine: Arc<Engine>,
        settings: Arc<RwLock<Settings>>,
        emit: Emit,
    ) -> Arc<Self> {
        Arc::new(Self {
            db,
            engine,
            settings,
            emit,
            state: Mutex::new(State::default()),
        })
    }

    fn lock(&self) -> std::sync::MutexGuard<'_, State> {
        self.state.lock().unwrap_or_else(|e| e.into_inner())
    }

    fn save(&self, task: &DownloadTask) {
        if let Err(e) = self.db.upsert_task(task) {
            log::error!("failed to persist download {}: {e}", task.id);
        }
        (self.emit)(DownloadEvent::Updated {
            task: Box::new(task.clone()),
        });
    }

    fn temp_dir(&self, id: &str) -> PathBuf {
        self.engine.temp_dir.join(id)
    }

    fn remove_temp(&self, id: &str) {
        let dir = self.temp_dir(id);
        if dir.exists()
            && let Err(e) = std::fs::remove_dir_all(&dir)
        {
            log::warn!("couldn't remove {}: {e}", dir.display());
        }
    }

    /// Loads persisted tasks. Downloads cut off by a quit or crash go back into the queue
    /// and resume from their partial files.
    pub fn load(self: &Arc<Self>) -> AppResult<()> {
        let tasks = self.db.list_tasks()?;
        let mut state = self.lock();
        for mut t in tasks {
            if t.status == DownloadStatus::Downloading {
                t.status = DownloadStatus::Queued;
                self.db.upsert_task(&t)?;
            }
            state.tasks.insert(t.id.clone(), t);
        }
        drop(state);
        self.schedule();
        Ok(())
    }

    pub fn list(&self) -> Vec<DownloadTask> {
        let mut state = self.lock();
        state
            .tasks
            .values_mut()
            .map(|t| {
                t.file_exists = t
                    .file_path
                    .as_deref()
                    .is_some_and(|p| Path::new(p).exists());
                t.clone()
            })
            .collect()
    }

    pub fn file_path(&self, id: &str) -> AppResult<PathBuf> {
        let state = self.lock();
        let task = state
            .tasks
            .get(id)
            .ok_or_else(|| AppError::unknown("Download not found."))?;
        let path = task
            .file_path
            .as_deref()
            .map(PathBuf::from)
            .filter(|p| p.exists());
        path.ok_or_else(|| {
            AppError::new(
                ErrorCode::FileMissing,
                "The downloaded file was moved or deleted.",
            )
        })
    }

    pub fn running_ids(&self) -> Vec<String> {
        self.lock().running.keys().cloned().collect()
    }

    pub fn create(
        self: &Arc<Self>,
        request: DownloadRequest,
        priority: bool,
    ) -> AppResult<DownloadTask> {
        validate_request(&request)?;
        let mut state = self.lock();
        let positions = state.tasks.values().map(|t| t.position);
        let position = if priority {
            positions.min().unwrap_or(0) - 1
        } else {
            positions.max().unwrap_or(0) + 1
        };
        let task = DownloadTask {
            id: uuid::Uuid::new_v4().to_string(),
            total_bytes: request.expected_bytes,
            request,
            status: DownloadStatus::Queued,
            phase: None,
            progress: 0.0,
            downloaded_bytes: 0,
            speed: None,
            eta: None,
            position,
            created_at: now_ms(),
            started_at: None,
            completed_at: None,
            file_path: None,
            file_size: None,
            file_exists: false,
            error: None,
            average_speed: None,
            peak_speed: None,
        };
        state.tasks.insert(task.id.clone(), task.clone());
        drop(state);
        self.save(&task);
        self.schedule();
        Ok(task)
    }

    /// Applies `f` to a task under the lock, then persists, emits and reschedules.
    /// `f` returns a pid to stop, if the change interrupts a running process.
    fn mutate(
        self: &Arc<Self>,
        id: &str,
        f: impl FnOnce(&mut DownloadTask, &mut HashMap<String, Running>) -> AppResult<Option<u32>>,
    ) -> AppResult<()> {
        let mut state = self.lock();
        let State { tasks, running } = &mut *state;
        let task = tasks
            .get_mut(id)
            .ok_or_else(|| AppError::unknown("Download not found."))?;
        let kill = f(task, running)?;
        task.speed = None;
        task.eta = None;
        let snapshot = task.clone();
        drop(state);
        if let Some(pid) = kill {
            kill_tree(pid);
        }
        self.save(&snapshot);
        self.schedule();
        Ok(())
    }

    fn stop_running(
        running: &mut HashMap<String, Running>,
        id: &str,
        reason: StopReason,
    ) -> Option<u32> {
        let r = running.get_mut(id)?;
        r.stop = Some(reason);
        r.pid
    }

    pub fn pause(self: &Arc<Self>, id: &str) -> AppResult<()> {
        self.mutate(id, |t, running| match t.status {
            DownloadStatus::Queued => {
                t.status = DownloadStatus::Paused;
                Ok(None)
            }
            DownloadStatus::Downloading => {
                t.status = DownloadStatus::Paused;
                t.phase = None;
                Ok(Self::stop_running(running, &t.id, StopReason::Pause))
            }
            s => Err(not_allowed("pause", s)),
        })
    }

    pub fn resume(self: &Arc<Self>, id: &str) -> AppResult<()> {
        self.mutate(id, |t, _| match t.status {
            DownloadStatus::Paused => {
                t.status = DownloadStatus::Queued;
                Ok(None)
            }
            s => Err(not_allowed("resume", s)),
        })
    }

    pub fn cancel(self: &Arc<Self>, id: &str) -> AppResult<()> {
        let mut was_idle = false;
        self.mutate(id, |t, running| match t.status {
            DownloadStatus::Queued | DownloadStatus::Paused => {
                t.status = DownloadStatus::Cancelled;
                was_idle = true;
                Ok(None)
            }
            DownloadStatus::Downloading => {
                t.status = DownloadStatus::Cancelled;
                t.phase = None;
                Ok(Self::stop_running(running, &t.id, StopReason::Cancel))
            }
            s => Err(not_allowed("cancel", s)),
        })?;
        if was_idle {
            self.remove_temp(id); // a running task cleans up once its process exits
        }
        Ok(())
    }

    pub fn retry(self: &Arc<Self>, id: &str) -> AppResult<()> {
        self.mutate(id, |t, _| match t.status {
            DownloadStatus::Failed | DownloadStatus::Cancelled => {
                t.status = DownloadStatus::Queued;
                t.error = None;
                t.progress = 0.0;
                t.downloaded_bytes = 0;
                t.completed_at = None;
                Ok(None)
            }
            s => Err(not_allowed("retry", s)),
        })
    }

    pub fn remove(self: &Arc<Self>, id: &str, delete_file: bool) -> AppResult<()> {
        let mut state = self.lock();
        let task = state
            .tasks
            .get(id)
            .ok_or_else(|| AppError::unknown("Download not found."))?;
        if task.status == DownloadStatus::Downloading {
            return Err(AppError::unknown(
                "Pause or cancel the download before removing it.",
            ));
        }
        if delete_file
            && task.status == DownloadStatus::Completed
            && let Some(path) = task.file_path.as_deref().filter(|p| Path::new(p).exists())
        {
            std::fs::remove_file(path)?;
        }
        state.tasks.remove(id);
        drop(state);
        self.remove_temp(id);
        self.db.delete_task(id)?;
        (self.emit)(DownloadEvent::Removed { id: id.to_string() });
        Ok(())
    }

    pub fn pause_all(self: &Arc<Self>) {
        let ids: Vec<String> = self
            .lock()
            .tasks
            .values()
            .filter(|t| {
                matches!(
                    t.status,
                    DownloadStatus::Queued | DownloadStatus::Downloading
                )
            })
            .map(|t| t.id.clone())
            .collect();
        for id in ids {
            let _ = self.pause(&id);
        }
    }

    pub fn resume_all(self: &Arc<Self>) {
        let ids: Vec<String> = self
            .lock()
            .tasks
            .values()
            .filter(|t| t.status == DownloadStatus::Paused)
            .map(|t| t.id.clone())
            .collect();
        for id in ids {
            let _ = self.resume(&id);
        }
    }

    pub fn reorder(self: &Arc<Self>, ids: &[String]) {
        let mut changed = Vec::new();
        {
            let mut state = self.lock();
            for (i, id) in ids.iter().enumerate() {
                if let Some(t) = state.tasks.get_mut(id)
                    && t.position != i as i64
                {
                    t.position = i as i64;
                    changed.push(t.clone());
                }
            }
        }
        for t in &changed {
            self.save(t);
        }
        self.schedule();
    }

    /// Stops all processes on quit. Their tasks stay "downloading" in the database and are
    /// re-queued on the next launch.
    pub fn shutdown(&self) {
        let pids: Vec<u32> = {
            let mut state = self.lock();
            state
                .running
                .values_mut()
                .filter_map(|r| {
                    r.stop = Some(StopReason::Shutdown);
                    r.pid
                })
                .collect()
        };
        for pid in pids {
            kill_tree(pid);
        }
    }

    /// Starts queued tasks, in queue order, until the concurrency limit is reached.
    pub fn schedule(self: &Arc<Self>) {
        let max = self
            .settings
            .read()
            .map(|s| s.max_concurrent_downloads)
            .unwrap_or(3) as usize;
        let started: Vec<DownloadTask> = {
            let mut state = self.lock();
            let active = state.running.len();
            if active >= max {
                return;
            }
            let mut queued: Vec<_> = state
                .tasks
                .values()
                .filter(|t| t.status == DownloadStatus::Queued)
                .map(|t| (t.position, t.created_at, t.id.clone()))
                .collect();
            queued.sort();
            let ids: Vec<String> = queued
                .into_iter()
                .take(max - active)
                .map(|(_, _, id)| id)
                .collect();
            ids.iter()
                .filter_map(|id| {
                    state.running.insert(id.clone(), Running::default());
                    let t = state.tasks.get_mut(id)?;
                    t.status = DownloadStatus::Downloading;
                    t.started_at.get_or_insert_with(now_ms);
                    t.phase = Some(if t.request.kind == MediaKind::Audio {
                        DownloadPhase::Audio
                    } else {
                        DownloadPhase::Video
                    });
                    t.error = None;
                    Some(t.clone())
                })
                .collect()
        };
        for task in started {
            self.save(&task);
            let manager = Arc::clone(self);
            tauri::async_runtime::spawn(async move { manager.run(task.id, task.request).await });
        }
    }

    async fn run(self: Arc<Self>, id: String, request: DownloadRequest) {
        let started = Instant::now();
        let result = self.execute(&id, &request).await;
        let stop = self.lock().running.remove(&id).and_then(|r| r.stop);

        let snapshot = {
            let mut state = self.lock();
            let Some(task) = state.tasks.get_mut(&id) else {
                return;
            }; // removed meanwhile
            task.speed = None;
            task.eta = None;
            match (stop, result) {
                (Some(StopReason::Shutdown), _) => return,
                (Some(StopReason::Pause), _) => {}
                (Some(StopReason::Cancel), _) => {}
                (None, Ok(run)) if run.success => {
                    let path = run.final_path.filter(|p| Path::new(p).exists());
                    let size = path
                        .as_deref()
                        .and_then(|p| std::fs::metadata(p).ok())
                        .map(|m| m.len());
                    task.status = DownloadStatus::Completed;
                    task.phase = None;
                    task.progress = 1.0;
                    task.completed_at = Some(now_ms());
                    task.file_exists = path.is_some();
                    task.file_path = path;
                    task.file_size = size;
                    if let Some(size) = size {
                        task.downloaded_bytes = size;
                        task.total_bytes = Some(size);
                    }
                    let secs = started.elapsed().as_secs_f64();
                    task.average_speed =
                        (secs > 0.0 && run.downloaded > 0).then(|| run.downloaded as f64 / secs);
                    task.peak_speed = run.peak_speed;
                }
                (None, Ok(run)) => {
                    task.status = DownloadStatus::Failed;
                    task.phase = None;
                    task.error = Some(classify_tool_error(&run.stderr));
                    task.peak_speed = run.peak_speed;
                }
                (None, Err(e)) => {
                    task.status = DownloadStatus::Failed;
                    task.phase = None;
                    task.error = Some(e);
                }
            }
            task.clone()
        };

        if matches!(
            snapshot.status,
            DownloadStatus::Completed | DownloadStatus::Cancelled
        ) {
            self.remove_temp(&id);
        }
        if let Some(e) = &snapshot.error {
            log::warn!("download {id} failed: {e}");
        }
        self.save(&snapshot);
        self.schedule();
    }

    async fn execute(&self, id: &str, request: &DownloadRequest) -> AppResult<RunResult> {
        self.engine.ensure_ready()?;
        let settings = self.settings.read().map(|s| s.clone()).unwrap_or_default();
        let temp = self.temp_dir(id);
        std::fs::create_dir_all(&temp)?;
        std::fs::create_dir_all(&request.output_dir)?;
        let args = build_args(request, &settings, &self.engine.bin_dir, &temp);

        let mut child = tool_command(&self.engine.ytdlp())
            .args(&args)
            // Standalone yt-dlp is Python: force UTF-8 so non-ASCII titles and paths survive the pipe.
            .env("PYTHONIOENCODING", "utf-8")
            .env("PYTHONUTF8", "1")
            .spawn()
            .map_err(|e| {
                AppError::new(
                    ErrorCode::EngineMissing,
                    format!("Couldn’t start yt-dlp: {e}"),
                )
            })?;

        let pid = child.id();
        let stop_now = {
            let mut state = self.lock();
            state.running.get_mut(id).map(|r| {
                r.pid = pid;
                r.stop.is_some() // paused/cancelled before the process existed
            })
        };
        if stop_now == Some(true)
            && let Some(pid) = pid
        {
            kill_tree(pid);
        }

        let mut stderr = child
            .stderr
            .take()
            .ok_or_else(|| AppError::unknown("No stderr"))?;
        let stderr_task = tauri::async_runtime::spawn(async move {
            let mut buf = Vec::new();
            let _ = stderr.read_to_end(&mut buf).await;
            tail(&String::from_utf8_lossy(&buf), 16_000)
        });

        let stdout = child
            .stdout
            .take()
            .ok_or_else(|| AppError::unknown("No stdout"))?;
        let mut reader = BufReader::new(stdout);
        let mut tracker = Tracker::new(request);
        let mut final_path = None;
        let mut last_emit = Instant::now() - EMIT_EVERY;
        let mut last_persist = Instant::now();
        let mut line = Vec::new();

        loop {
            line.clear();
            if reader.read_until(b'\n', &mut line).await? == 0 {
                break;
            }
            let text = String::from_utf8_lossy(&line);
            let text = text.trim_end();
            if let Some(p) = parse_progress(text) {
                tracker.update(&p);
            } else if let Some(path) = text.strip_prefix(FILE_PREFIX) {
                final_path = Some(path.trim().to_string());
                continue;
            } else {
                continue;
            }
            if last_emit.elapsed() >= EMIT_EVERY || tracker.phase == DownloadPhase::Processing {
                last_emit = Instant::now();
                let persist = last_persist.elapsed() >= PERSIST_EVERY;
                if persist {
                    last_persist = Instant::now();
                }
                self.apply_progress(id, &tracker, persist);
            }
        }

        let status = child.wait().await?;
        let stderr = stderr_task.await.unwrap_or_default();
        Ok(RunResult {
            success: status.success(),
            final_path,
            stderr,
            downloaded: tracker.downloaded(),
            peak_speed: tracker.peak_speed,
        })
    }

    fn apply_progress(&self, id: &str, tracker: &Tracker, persist: bool) {
        let snapshot = {
            let mut state = self.lock();
            let Some(t) = state.tasks.get_mut(id) else {
                return;
            };
            if t.status != DownloadStatus::Downloading {
                return; // paused/cancelled while output was still arriving
            }
            let (progress, downloaded, total) = tracker.snapshot();
            t.progress = progress;
            t.downloaded_bytes = downloaded;
            t.total_bytes = total;
            t.speed = tracker.speed;
            t.eta = tracker.eta;
            t.phase = Some(tracker.phase);
            t.peak_speed = tracker.peak_speed;
            t.clone()
        };
        if persist {
            let _ = self.db.upsert_task(&snapshot);
        }
        (self.emit)(DownloadEvent::Updated {
            task: Box::new(snapshot),
        });
    }
}

struct RunResult {
    success: bool,
    final_path: Option<String>,
    stderr: String,
    downloaded: u64,
    peak_speed: Option<f64>,
}

#[derive(Debug, PartialEq)]
struct ProgressLine {
    format_id: String,
    has_video: bool,
    downloaded: u64,
    total: Option<u64>,
    speed: Option<f64>,
    eta: Option<f64>,
}

fn parse_progress(line: &str) -> Option<ProgressLine> {
    let mut parts = line.strip_prefix(PROGRESS_PREFIX)?.split('|');
    let mut next = || {
        parts
            .next()
            .map(str::trim)
            .filter(|v| *v != "NA" && *v != "None" && !v.is_empty())
    };
    let format_id = next().unwrap_or("").to_string();
    let vcodec = next();
    let num = |v: Option<&str>| {
        v.and_then(|v| v.parse::<f64>().ok())
            .filter(|n| n.is_finite() && *n >= 0.0)
    };
    let downloaded = num(next())? as u64;
    let total = num(next());
    let estimate = num(next());
    Some(ProgressLine {
        format_id,
        has_video: vcodec.is_some_and(|v| v != "none"),
        downloaded,
        total: total.or(estimate).map(|n| n as u64),
        speed: num(next()),
        eta: num(next()),
    })
}

/// Turns per-stream progress into one overall figure. A video+audio download is two streams
/// back to back; bytes of finished streams are carried over so the bar doesn't restart.
struct Tracker {
    expected: Option<u64>,
    kind: MediaKind,
    /// Streams in the selector, e.g. 2 for "137+140".
    streams: usize,
    stream_index: usize,
    finished_bytes: u64,
    current_id: Option<String>,
    current_downloaded: u64,
    current_total: Option<u64>,
    phase: DownloadPhase,
    speed: Option<f64>,
    eta: Option<f64>,
    peak_speed: Option<f64>,
}

impl Tracker {
    fn new(request: &DownloadRequest) -> Self {
        Self {
            expected: request.expected_bytes.filter(|b| *b > 0),
            kind: request.kind,
            streams: request.format_selector.split('+').count(),
            stream_index: 0,
            finished_bytes: 0,
            current_id: None,
            current_downloaded: 0,
            current_total: None,
            phase: if request.kind == MediaKind::Audio {
                DownloadPhase::Audio
            } else {
                DownloadPhase::Video
            },
            speed: None,
            eta: None,
            peak_speed: None,
        }
    }

    fn update(&mut self, p: &ProgressLine) {
        if self.current_id.as_deref() != Some(p.format_id.as_str()) {
            if self.current_id.is_some() {
                self.finished_bytes += self
                    .current_total
                    .unwrap_or(self.current_downloaded)
                    .max(self.current_downloaded);
                self.stream_index += 1;
            }
            self.current_id = Some(p.format_id.clone());
        }
        self.current_downloaded = p.downloaded;
        self.current_total = p.total;
        // Once the last stream is fully downloaded, FFmpeg merges/converts/embeds next.
        let last_done =
            self.stream_index + 1 >= self.streams && p.total.is_some_and(|t| p.downloaded >= t);
        self.phase = if last_done {
            DownloadPhase::Processing
        } else if self.kind == MediaKind::Video && p.has_video {
            DownloadPhase::Video
        } else {
            DownloadPhase::Audio
        };
        self.speed = p.speed;
        self.eta = p.eta;
        if let Some(s) = p.speed {
            self.peak_speed = Some(self.peak_speed.map_or(s, |peak| peak.max(s)));
        }
    }

    fn downloaded(&self) -> u64 {
        self.finished_bytes + self.current_downloaded
    }

    /// (progress 0..0.99, downloaded bytes, total bytes). 100% is only reported on completion.
    fn snapshot(&self) -> (f64, u64, Option<u64>) {
        let downloaded = self.downloaded();
        let total = self
            .expected
            .filter(|e| *e >= downloaded)
            .or(self.current_total.map(|t| self.finished_bytes + t));
        let progress = match total {
            Some(t) if t > 0 => (downloaded as f64 / t as f64).min(0.99),
            _ => 0.0,
        };
        (progress, downloaded, total)
    }
}

fn sanitize_filename(name: &str) -> String {
    let cleaned: String = name
        .chars()
        .filter(|c| !c.is_control() && !r#"<>:"/\|?*"#.contains(*c))
        .collect();
    // `%` starts a yt-dlp template field; escape it so user text is taken literally.
    cleaned.trim().trim_end_matches('.').replace('%', "%%")
}

fn is_safe_token(s: &str, extra: &str) -> bool {
    !s.is_empty()
        && s.len() <= 200
        && s.chars()
            .all(|c| c.is_ascii_alphanumeric() || "-_".contains(c) || extra.contains(c))
}

pub fn validate_request(r: &DownloadRequest) -> AppResult<()> {
    validate_url(&r.url)?;
    let invalid = |m: &str| Err(AppError::unknown(m));
    if !is_safe_token(&r.format_selector, "+./=") {
        return invalid("Invalid format selection.");
    }
    if !Path::new(&r.output_dir).is_absolute() {
        return Err(AppError::new(
            ErrorCode::PermissionDenied,
            "Choose a download folder first (Settings → Downloads).",
        ));
    }
    if r.subtitles.enabled && !r.subtitles.languages.iter().all(|l| is_safe_token(l, ".")) {
        return invalid("Invalid subtitle language code.");
    }
    if r.kind == MediaKind::Video && !r.container.is_video()
        || r.kind == MediaKind::Audio && r.container.is_video()
    {
        return invalid("The format doesn’t match the download type.");
    }
    Ok(())
}

fn build_args(r: &DownloadRequest, s: &Settings, bin_dir: &Path, temp: &Path) -> Vec<String> {
    let name = r
        .filename
        .as_deref()
        .map(sanitize_filename)
        .filter(|n| !n.is_empty())
        .unwrap_or_else(|| s.filename_template.trim().to_string());
    let mut a: Vec<String> = [
        "--ignore-config",
        "--no-playlist",
        "--newline",
        "--no-colors",
        "--progress",
        "--progress-template",
        PROGRESS_TEMPLATE,
        "--print",
        "after_move:MFFILE %(filepath)s",
    ]
    .iter()
    .map(|s| s.to_string())
    .collect();
    a.extend(["--ffmpeg-location".into(), bin_dir.display().to_string()]);
    a.extend([
        "-P".into(),
        format!("home:{}", r.output_dir),
        "-P".into(),
        format!("temp:{}", temp.display()),
    ]);
    a.extend([
        "-o".into(),
        format!("{name}.%(ext)s"),
        "-f".into(),
        r.format_selector.clone(),
    ]);
    a.extend(network_args(s));
    if s.speed_limit_kbps > 0 {
        a.extend(["--limit-rate".into(), format!("{}K", s.speed_limit_kbps)]);
    }
    a.push(match s.overwrite {
        Overwrite::Skip => "--no-overwrites".into(),
        Overwrite::Overwrite => "--force-overwrites".into(),
    });
    let container = r.container.as_str().to_string();
    match r.kind {
        MediaKind::Video => {
            a.extend(["--merge-output-format".into(), container.clone()]);
            if r.delivery == Delivery::Remux {
                a.extend(["--remux-video".into(), container]);
            }
        }
        MediaKind::Audio => {
            let quality = r.audio_bitrate.map_or("0".to_string(), |b| format!("{b}K"));
            a.extend([
                "-x".into(),
                "--audio-format".into(),
                container,
                "--audio-quality".into(),
                quality,
            ]);
        }
    }
    if r.subtitles.enabled && r.container.is_video() {
        a.extend([
            "--write-subs".into(),
            "--sub-langs".into(),
            r.subtitles.languages.join(","),
        ]);
        if r.subtitles.embed {
            a.push("--embed-subs".into());
        }
    }
    if r.embed_metadata {
        a.push("--embed-metadata".into());
    }
    if r.embed_thumbnail {
        a.push("--embed-thumbnail".into());
    }
    a.extend(["--".into(), r.url.clone()]);
    a
}

#[cfg(test)]
mod tests {
    use super::*;

    fn request() -> DownloadRequest {
        serde_json::from_value(serde_json::json!({
            "url": "https://www.youtube.com/watch?v=abc", "title": "T", "thumbnail": null, "sourceName": "YouTube",
            "creator": null, "duration": 10.0, "kind": "video", "quality": "1080p", "container": "mkv", "delivery": "remux",
            "formatSelector": "137+140", "audioBitrate": null, "expectedBytes": 1000, "outputDir": if cfg!(windows) { "C:\\out" } else { "/out" },
            "filename": "My: 100% file", "subtitles": { "enabled": true, "languages": ["en", "de"], "embed": true },
            "embedMetadata": true, "embedThumbnail": false
        }))
        .unwrap()
    }

    #[test]
    fn parses_progress_lines() {
        let p = parse_progress("MFP|137|avc1.640028|1024|4096|NA|2048.5|3").unwrap();
        assert_eq!(
            p,
            ProgressLine {
                format_id: "137".into(),
                has_video: true,
                downloaded: 1024,
                total: Some(4096),
                speed: Some(2048.5),
                eta: Some(3.0)
            }
        );
        let p = parse_progress("MFP|140|none|10|NA|500.0|NA|NA").unwrap();
        assert!(!p.has_video);
        assert_eq!(p.total, Some(500));
        assert_eq!(p.speed, None);
        assert!(parse_progress("[download] 10%").is_none());
        assert!(parse_progress("MFP|1|none|NA|NA|NA|NA|NA").is_none());
    }

    #[test]
    fn tracks_progress_across_streams() {
        let mut t = Tracker::new(&request());
        t.update(&parse_progress("MFP|137|avc1|600|800|NA|10|1").unwrap());
        assert_eq!(t.snapshot(), (0.6, 600, Some(1000)));
        assert_eq!(t.phase, DownloadPhase::Video);
        t.update(&parse_progress("MFP|140|none|100|200|NA|10|1").unwrap());
        assert_eq!(t.snapshot(), (0.9, 900, Some(1000)));
        assert_eq!(t.phase, DownloadPhase::Audio);
        t.update(&parse_progress("MFP|140|none|200|200|NA|10|1").unwrap());
        assert_eq!(t.snapshot().0, 0.99); // 100% only once the file is finished
        assert_eq!(t.phase, DownloadPhase::Processing);
    }

    #[test]
    fn falls_back_to_stream_totals_without_an_estimate() {
        let mut r = request();
        r.expected_bytes = None;
        let mut t = Tracker::new(&r);
        t.update(&parse_progress("MFP|137|avc1|50|100|NA|NA|NA").unwrap());
        assert_eq!(t.snapshot(), (0.5, 50, Some(100)));
    }

    #[test]
    fn builds_safe_arguments() {
        let s = Settings {
            speed_limit_kbps: 500,
            proxy: "socks5://127.0.0.1:9050".into(),
            ..Settings::default()
        };
        let args = build_args(&request(), &s, Path::new("/bin"), Path::new("/tmp/x"));
        let joined = args.join(" ");
        assert!(joined.contains("-o My 100%% file.%(ext)s"));
        assert!(joined.contains("-f 137+140"));
        assert!(joined.contains("--remux-video mkv"));
        assert!(joined.contains("--limit-rate 500K"));
        assert!(joined.contains("--proxy socks5://127.0.0.1:9050"));
        assert!(joined.contains("--sub-langs en,de --embed-subs"));
        assert!(joined.contains("--no-overwrites"));
        assert!(!joined.contains("--embed-thumbnail"));
        assert_eq!(args[args.len() - 2], "--");
        assert_eq!(args.last().unwrap(), "https://www.youtube.com/watch?v=abc");
    }

    #[test]
    fn builds_audio_conversion_arguments() {
        let mut r = request();
        r.kind = MediaKind::Audio;
        r.container = Container::Mp3;
        r.audio_bitrate = Some(192);
        let joined =
            build_args(&r, &Settings::default(), Path::new("/b"), Path::new("/t")).join(" ");
        assert!(joined.contains("-x --audio-format mp3 --audio-quality 192K"));
        assert!(!joined.contains("--write-subs"));
    }

    #[test]
    fn validates_requests() {
        assert!(validate_request(&request()).is_ok());
        let mut r = request();
        r.format_selector = "137; rm -rf /".into();
        assert!(validate_request(&r).is_err());
        let mut r = request();
        r.output_dir = "relative/dir".into();
        assert!(validate_request(&r).is_err());
        let mut r = request();
        r.container = Container::Mp3;
        assert!(validate_request(&r).is_err());
        let mut r = request();
        r.url = "file:///etc/passwd".into();
        assert!(validate_request(&r).is_err());
    }

    #[test]
    fn sanitizes_filenames() {
        assert_eq!(sanitize_filename(" a/b\\c:d*e?. "), "abcde");
        assert_eq!(sanitize_filename("50%"), "50%%");
    }
}
