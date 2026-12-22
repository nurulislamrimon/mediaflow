//! Tauri command surface. Names and argument shapes match src/services/tauri/index.ts.

use std::sync::{Arc, RwLock};

use tauri::{AppHandle, State};
use tauri_plugin_opener::OpenerExt;

use crate::analysis;
use crate::db::Db;
use crate::downloads::DownloadManager;
use crate::engine::Engine;
use crate::error::{AppError, AppResult};
use crate::models::{DownloadRequest, DownloadTask, EngineStatus, MediaInfo};
use crate::settings::Settings;

pub const RELEASES_URL: &str = "https://github.com/nurulislamrimon/mediaflow/releases";

pub struct AppState {
    pub db: Arc<Db>,
    pub engine: Arc<Engine>,
    pub settings: Arc<RwLock<Settings>>,
    pub downloads: Arc<DownloadManager>,
}

impl AppState {
    pub fn settings(&self) -> Settings {
        self.settings.read().map(|s| s.clone()).unwrap_or_default()
    }
}

type Cmd<'a> = State<'a, AppState>;

#[tauri::command]
pub async fn analyze_url(state: Cmd<'_>, url: String) -> AppResult<MediaInfo> {
    let settings = state.settings();
    analysis::analyze(&state.engine, &settings, &url).await
}

#[tauri::command]
pub fn list_downloads(state: Cmd<'_>) -> Vec<DownloadTask> {
    state.downloads.list()
}

#[tauri::command]
pub fn create_download(
    state: Cmd<'_>,
    request: DownloadRequest,
    priority: bool,
) -> AppResult<DownloadTask> {
    state.downloads.create(request, priority)
}

#[tauri::command]
pub fn pause_download(state: Cmd<'_>, id: String) -> AppResult<()> {
    state.downloads.pause(&id)
}

#[tauri::command]
pub fn resume_download(state: Cmd<'_>, id: String) -> AppResult<()> {
    state.downloads.resume(&id)
}

#[tauri::command]
pub fn cancel_download(state: Cmd<'_>, id: String) -> AppResult<()> {
    state.downloads.cancel(&id)
}

#[tauri::command]
pub fn retry_download(state: Cmd<'_>, id: String) -> AppResult<()> {
    state.downloads.retry(&id)
}

#[tauri::command]
pub fn remove_download(state: Cmd<'_>, id: String, delete_file: bool) -> AppResult<()> {
    state.downloads.remove(&id, delete_file)
}

#[tauri::command]
pub fn pause_all(state: Cmd<'_>) {
    state.downloads.pause_all()
}

#[tauri::command]
pub fn resume_all(state: Cmd<'_>) {
    state.downloads.resume_all()
}

#[tauri::command]
pub fn reorder_downloads(state: Cmd<'_>, ids: Vec<String>) {
    state.downloads.reorder(&ids)
}

#[tauri::command]
pub fn get_settings(state: Cmd<'_>) -> Settings {
    state.settings()
}

fn store_settings(state: &AppState, next: Settings) -> AppResult<Settings> {
    state.db.save_settings(&next)?;
    *state
        .settings
        .write()
        .map_err(|_| AppError::unknown("Settings are unavailable."))? = next.clone();
    // A higher concurrency limit can start queued work right away.
    state.downloads.schedule();
    Ok(next)
}

#[tauri::command]
pub fn update_settings(state: Cmd<'_>, patch: serde_json::Value) -> AppResult<Settings> {
    let next = state.settings().merged(patch)?;
    store_settings(&state, next)
}

#[tauri::command]
pub fn reset_settings(app: AppHandle, state: Cmd<'_>) -> AppResult<Settings> {
    store_settings(&state, crate::default_settings(&app))
}

#[tauri::command]
pub fn open_download_file(app: AppHandle, state: Cmd<'_>, id: String) -> AppResult<()> {
    let path = state.downloads.file_path(&id)?;
    app.opener()
        .open_path(path.display().to_string(), None::<&str>)
        .map_err(|e| AppError::unknown(e.to_string()))
}

#[tauri::command]
pub fn reveal_download_file(app: AppHandle, state: Cmd<'_>, id: String) -> AppResult<()> {
    let path = state.downloads.file_path(&id)?;
    app.opener()
        .reveal_item_in_dir(path)
        .map_err(|e| AppError::unknown(e.to_string()))
}

#[tauri::command]
pub fn open_app_directory(app: AppHandle, state: Cmd<'_>, dir: String) -> AppResult<()> {
    let path = match dir.as_str() {
        "downloads" => state.settings().download_dir.into(),
        "temp" => state.engine.temp_dir.clone(),
        "logs" => state.engine.logs_dir.clone(),
        _ => return Err(AppError::unknown("Unknown folder.")),
    };
    std::fs::create_dir_all(&path)?;
    app.opener()
        .open_path(path.display().to_string(), None::<&str>)
        .map_err(|e| AppError::unknown(e.to_string()))
}

#[tauri::command]
pub fn open_releases_page(app: AppHandle) -> AppResult<()> {
    app.opener()
        .open_url(RELEASES_URL, None::<&str>)
        .map_err(|e| AppError::unknown(e.to_string()))
}

#[tauri::command]
pub fn clear_cache(state: Cmd<'_>) -> u64 {
    state.engine.clear_temp(&state.downloads.running_ids())
}

#[tauri::command]
pub fn quit_app(app: AppHandle) {
    app.exit(0);
}

#[tauri::command]
pub async fn engine_status(state: Cmd<'_>) -> AppResult<EngineStatus> {
    Ok(state.engine.status().await)
}

#[tauri::command]
pub async fn update_engine(state: Cmd<'_>) -> AppResult<EngineStatus> {
    state.engine.update_ytdlp().await?;
    Ok(state.engine.status().await)
}
