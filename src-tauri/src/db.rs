//! SQLite persistence for downloads (queue + history) and settings.

use std::path::Path;
use std::sync::Mutex;

use rusqlite::{Connection, OptionalExtension, Row, params};

use crate::error::AppResult;
use crate::models::{DownloadStatus, DownloadTask};
use crate::settings::Settings;

/// Ordered migrations; `PRAGMA user_version` records how many have run. Append only.
const MIGRATIONS: &[&str] = &["CREATE TABLE downloads (
        id               TEXT PRIMARY KEY,
        request          TEXT NOT NULL,
        status           TEXT NOT NULL,
        position         INTEGER NOT NULL,
        progress         REAL NOT NULL DEFAULT 0,
        downloaded_bytes INTEGER NOT NULL DEFAULT 0,
        total_bytes      INTEGER,
        created_at       INTEGER NOT NULL,
        started_at       INTEGER,
        completed_at     INTEGER,
        file_path        TEXT,
        file_size        INTEGER,
        error            TEXT,
        average_speed    REAL,
        peak_speed       REAL
    );
    CREATE INDEX downloads_status ON downloads(status);
    CREATE TABLE settings (
        id   INTEGER PRIMARY KEY CHECK (id = 1),
        data TEXT NOT NULL
    );"];

pub struct Db {
    conn: Mutex<Connection>,
}

impl Db {
    pub fn open(path: &Path) -> AppResult<Self> {
        Self::init(Connection::open(path)?)
    }

    #[cfg(test)]
    pub fn in_memory() -> AppResult<Self> {
        Self::init(Connection::open_in_memory()?)
    }

    fn init(mut conn: Connection) -> AppResult<Self> {
        conn.pragma_update(None, "journal_mode", "WAL")?;
        conn.pragma_update(None, "foreign_keys", true)?;
        let version: i64 = conn.pragma_query_value(None, "user_version", |r| r.get(0))?;
        for (i, sql) in MIGRATIONS.iter().enumerate().skip(version as usize) {
            let tx = conn.transaction()?;
            tx.execute_batch(sql)?;
            tx.pragma_update(None, "user_version", (i + 1) as i64)?;
            tx.commit()?;
            log::info!("applied database migration {}", i + 1);
        }
        Ok(Self {
            conn: Mutex::new(conn),
        })
    }

    fn conn(&self) -> std::sync::MutexGuard<'_, Connection> {
        // A panic while holding the lock can't leave SQLite inconsistent; keep going.
        self.conn.lock().unwrap_or_else(|e| e.into_inner())
    }

    pub fn load_settings(&self) -> AppResult<Settings> {
        let data: Option<String> = self
            .conn()
            .query_row("SELECT data FROM settings WHERE id = 1", [], |r| r.get(0))
            .optional()?;
        Ok(data
            .and_then(|d| serde_json::from_str(&d).ok())
            .unwrap_or_default())
    }

    pub fn save_settings(&self, settings: &Settings) -> AppResult<()> {
        self.conn().execute(
            "INSERT INTO settings (id, data) VALUES (1, ?1) ON CONFLICT(id) DO UPDATE SET data = excluded.data",
            [serde_json::to_string(settings)?],
        )?;
        Ok(())
    }

    pub fn upsert_task(&self, t: &DownloadTask) -> AppResult<()> {
        let error = t.error.as_ref().map(serde_json::to_string).transpose()?;
        self.conn().execute(
            "INSERT INTO downloads (id, request, status, position, progress, downloaded_bytes, total_bytes, created_at,
                                    started_at, completed_at, file_path, file_size, error, average_speed, peak_speed)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)
             ON CONFLICT(id) DO UPDATE SET
                status = excluded.status, position = excluded.position, progress = excluded.progress,
                downloaded_bytes = excluded.downloaded_bytes, total_bytes = excluded.total_bytes,
                started_at = excluded.started_at, completed_at = excluded.completed_at, file_path = excluded.file_path,
                file_size = excluded.file_size, error = excluded.error, average_speed = excluded.average_speed,
                peak_speed = excluded.peak_speed",
            params![
                t.id,
                serde_json::to_string(&t.request)?,
                t.status.as_str(),
                t.position,
                t.progress,
                t.downloaded_bytes as i64,
                t.total_bytes.map(|b| b as i64),
                t.created_at,
                t.started_at,
                t.completed_at,
                t.file_path,
                t.file_size.map(|b| b as i64),
                error,
                t.average_speed,
                t.peak_speed,
            ],
        )?;
        Ok(())
    }

    pub fn delete_task(&self, id: &str) -> AppResult<()> {
        self.conn()
            .execute("DELETE FROM downloads WHERE id = ?1", [id])?;
        Ok(())
    }

    pub fn list_tasks(&self) -> AppResult<Vec<DownloadTask>> {
        let conn = self.conn();
        let mut stmt = conn.prepare(
            "SELECT id, request, status, position, progress, downloaded_bytes, total_bytes, created_at, started_at,
                    completed_at, file_path, file_size, error, average_speed, peak_speed
             FROM downloads ORDER BY position",
        )?;
        let rows = stmt.query_map([], row_to_task)?;
        let mut tasks = Vec::new();
        for row in rows {
            match row? {
                Some(t) => tasks.push(t),
                None => log::warn!("skipping a download row with an unreadable request"),
            }
        }
        Ok(tasks)
    }
}

fn row_to_task(r: &Row) -> rusqlite::Result<Option<DownloadTask>> {
    let request: String = r.get(1)?;
    let Ok(request) = serde_json::from_str(&request) else {
        return Ok(None);
    };
    let error: Option<String> = r.get(12)?;
    let file_path: Option<String> = r.get(10)?;
    Ok(Some(DownloadTask {
        id: r.get(0)?,
        request,
        status: DownloadStatus::parse(&r.get::<_, String>(2)?),
        phase: None,
        progress: r.get(4)?,
        downloaded_bytes: r.get::<_, i64>(5)? as u64,
        total_bytes: r.get::<_, Option<i64>>(6)?.map(|b| b as u64),
        speed: None,
        eta: None,
        position: r.get(3)?,
        created_at: r.get(7)?,
        started_at: r.get(8)?,
        completed_at: r.get(9)?,
        file_exists: file_path.as_deref().is_some_and(|p| Path::new(p).exists()),
        file_path,
        file_size: r.get::<_, Option<i64>>(11)?.map(|b| b as u64),
        error: error.and_then(|e| serde_json::from_str(&e).ok()),
        average_speed: r.get(13)?,
        peak_speed: r.get(14)?,
    }))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::*;

    pub fn sample_task(id: &str, position: i64) -> DownloadTask {
        DownloadTask {
            id: id.into(),
            request: DownloadRequest {
                url: "https://example.com/v".into(),
                title: "T".into(),
                thumbnail: None,
                source_name: "Example".into(),
                creator: None,
                duration: Some(10.0),
                kind: MediaKind::Video,
                quality: "best".into(),
                container: Container::Mp4,
                delivery: Delivery::Native,
                format_selector: "137+140".into(),
                audio_bitrate: None,
                expected_bytes: Some(100),
                output_dir: "/tmp".into(),
                filename: None,
                subtitles: SubtitleOptions {
                    enabled: false,
                    languages: vec![],
                    embed: false,
                },
                embed_metadata: true,
                embed_thumbnail: false,
            },
            status: DownloadStatus::Queued,
            phase: None,
            progress: 0.0,
            downloaded_bytes: 0,
            total_bytes: None,
            speed: None,
            eta: None,
            position,
            created_at: 1,
            started_at: None,
            completed_at: None,
            file_path: None,
            file_size: None,
            file_exists: false,
            error: None,
            average_speed: None,
            peak_speed: None,
        }
    }

    #[test]
    fn migrates_and_round_trips_tasks() {
        let db = Db::in_memory().unwrap();
        let mut t = sample_task("a", 2);
        db.upsert_task(&t).unwrap();
        db.upsert_task(&sample_task("b", 1)).unwrap();
        t.status = DownloadStatus::Failed;
        t.error = Some(crate::error::AppError::new(
            crate::error::ErrorCode::Network,
            "x",
        ));
        db.upsert_task(&t).unwrap();

        let tasks = db.list_tasks().unwrap();
        assert_eq!(
            tasks.iter().map(|t| t.id.as_str()).collect::<Vec<_>>(),
            ["b", "a"]
        );
        assert_eq!(tasks[1].status, DownloadStatus::Failed);
        assert_eq!(
            tasks[1].error.as_ref().unwrap().code,
            crate::error::ErrorCode::Network
        );

        db.delete_task("a").unwrap();
        assert_eq!(db.list_tasks().unwrap().len(), 1);
    }

    #[test]
    fn persists_settings() {
        let db = Db::in_memory().unwrap();
        assert_eq!(db.load_settings().unwrap(), Settings::default());
        let s = Settings {
            max_concurrent_downloads: 7,
            ..Settings::default()
        };
        db.save_settings(&s).unwrap();
        assert_eq!(db.load_settings().unwrap().max_concurrent_downloads, 7);
    }
}
