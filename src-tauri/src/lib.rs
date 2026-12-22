mod analysis;
mod commands;
mod db;
mod downloads;
mod engine;
mod error;
mod models;
mod settings;

use std::sync::{Arc, RwLock};

use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, RunEvent, WindowEvent};

use commands::AppState;
use settings::{CloseBehavior, Settings};

/// Defaults that depend on the machine (the user's Downloads folder).
pub(crate) fn default_settings(app: &AppHandle) -> Settings {
    let download_dir = app
        .path()
        .download_dir()
        .map(|d| d.display().to_string())
        .unwrap_or_default();
    Settings {
        download_dir,
        ..Settings::default()
    }
}

fn show_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

fn build_tray(app: &AppHandle) -> tauri::Result<()> {
    let open = MenuItem::with_id(app, "open", "Open MediaFlow", true, None::<&str>)?;
    let pause = MenuItem::with_id(app, "pause_all", "Pause all", true, None::<&str>)?;
    let resume = MenuItem::with_id(app, "resume_all", "Resume all", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(
        app,
        &[
            &open,
            &PredefinedMenuItem::separator(app)?,
            &pause,
            &resume,
            &PredefinedMenuItem::separator(app)?,
            &quit,
        ],
    )?;

    let mut tray = TrayIconBuilder::with_id("main")
        .tooltip("MediaFlow")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| {
            let state = app.state::<AppState>();
            match event.id.as_ref() {
                "open" => show_main_window(app),
                "pause_all" => state.downloads.pause_all(),
                "resume_all" => state.downloads.resume_all(),
                "quit" => app.exit(0),
                _ => {}
            }
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main_window(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app)?;
    Ok(())
}

fn setup(app: &mut tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    let handle = app.handle().clone();
    let data_dir = app.path().app_data_dir()?;
    let logs_dir = app.path().app_log_dir()?;
    std::fs::create_dir_all(&data_dir)?;

    let db = Arc::new(db::Db::open(&data_dir.join("mediaflow.db"))?);
    let mut settings = db.load_settings()?;
    if settings.download_dir.is_empty() {
        settings.download_dir = default_settings(&handle).download_dir;
        db.save_settings(&settings)?;
    }

    let engine = Arc::new(engine::Engine {
        bin_dir: data_dir.join("bin"),
        temp_dir: data_dir.join("tmp"),
        logs_dir,
    });
    if let Err(e) = engine.prepare() {
        log::error!("couldn't prepare download engine: {e}");
    }

    let settings = Arc::new(RwLock::new(settings));
    let emitter = handle.clone();
    let downloads = downloads::DownloadManager::new(
        db.clone(),
        engine.clone(),
        settings.clone(),
        Box::new(move |event| {
            if let Err(e) = emitter.emit(downloads::EVENT, event) {
                log::warn!("failed to emit download event: {e}");
            }
        }),
    );
    app.manage(AppState {
        db,
        engine,
        settings,
        downloads: downloads.clone(),
    });
    downloads.load()?;
    build_tray(&handle)?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut builder = tauri::Builder::default();

    #[cfg(desktop)]
    {
        // Must be registered first: a second launch focuses the running window instead.
        builder = builder
            .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
                show_main_window(app)
            }))
            .plugin(tauri_plugin_autostart::init(
                tauri_plugin_autostart::MacosLauncher::LaunchAgent,
                None,
            ));
    }

    let app = builder
        .plugin(
            tauri_plugin_log::Builder::default()
                .level(log::LevelFilter::Info)
                .targets([
                    tauri_plugin_log::Target::new(tauri_plugin_log::TargetKind::Stdout),
                    tauri_plugin_log::Target::new(tauri_plugin_log::TargetKind::LogDir {
                        file_name: Some("mediaflow".into()),
                    }),
                ])
                .max_file_size(5_000_000)
                .build(),
        )
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .setup(setup)
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                let keep_running = window
                    .app_handle()
                    .try_state::<AppState>()
                    .is_some_and(|s| s.settings().close_behavior == CloseBehavior::Tray);
                if keep_running {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::analyze_url,
            commands::list_downloads,
            commands::create_download,
            commands::pause_download,
            commands::resume_download,
            commands::cancel_download,
            commands::retry_download,
            commands::remove_download,
            commands::pause_all,
            commands::resume_all,
            commands::reorder_downloads,
            commands::get_settings,
            commands::update_settings,
            commands::reset_settings,
            commands::open_download_file,
            commands::reveal_download_file,
            commands::open_app_directory,
            commands::open_releases_page,
            commands::clear_cache,
            commands::quit_app,
            commands::engine_status,
            commands::update_engine,
        ])
        .build(tauri::generate_context!())
        .expect("error while building MediaFlow");

    app.run(|app, event| {
        if let RunEvent::Exit = event
            && let Some(state) = app.try_state::<AppState>()
        {
            state.downloads.shutdown();
        }
    });
}
