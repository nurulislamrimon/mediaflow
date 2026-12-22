use serde::{Deserialize, Serialize};

use crate::error::{AppError, AppResult};

/// Mirrors `Settings` in src/types/settings.ts. Unknown/missing fields fall back to defaults,
/// so older databases keep working when settings are added.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct Settings {
    pub theme: String,
    pub language: String,
    pub launch_on_startup: bool,
    pub close_behavior: CloseBehavior,
    pub notifications: bool,
    pub clipboard_monitoring: bool,
    pub download_dir: String,
    pub max_concurrent_downloads: u32,
    pub default_video_quality: String,
    pub default_video_container: String,
    pub default_audio_quality: String,
    pub default_audio_container: String,
    pub filename_template: String,
    pub overwrite: Overwrite,
    pub embed_metadata: bool,
    pub embed_thumbnail: bool,
    pub speed_limit_kbps: u32,
    pub connection_timeout_secs: u32,
    pub retry_attempts: u32,
    pub retry_delay_secs: u32,
    pub proxy: String,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum CloseBehavior {
    Tray,
    Quit,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Overwrite {
    Skip,
    Overwrite,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            theme: "system".into(),
            language: "en".into(),
            launch_on_startup: false,
            close_behavior: CloseBehavior::Tray,
            notifications: true,
            clipboard_monitoring: false,
            download_dir: String::new(),
            max_concurrent_downloads: 3,
            default_video_quality: "best".into(),
            default_video_container: "mp4".into(),
            default_audio_quality: "best".into(),
            default_audio_container: "mp3".into(),
            filename_template: "%(title)s".into(),
            overwrite: Overwrite::Skip,
            embed_metadata: true,
            embed_thumbnail: true,
            speed_limit_kbps: 0,
            connection_timeout_secs: 30,
            retry_attempts: 5,
            retry_delay_secs: 3,
            proxy: String::new(),
        }
    }
}

fn check(ok: bool, message: &str) -> AppResult<()> {
    if ok {
        Ok(())
    } else {
        Err(AppError::unknown(message))
    }
}

fn one_of(value: &str, allowed: &[&str]) -> bool {
    allowed.contains(&value)
}

impl Settings {
    /// Same rules as validateSettings() in the frontend; the backend never trusts the UI.
    pub fn validate(&self) -> AppResult<()> {
        check(
            one_of(&self.theme, &["light", "dark", "system"]),
            "Invalid theme.",
        )?;
        check(
            (1..=10).contains(&self.max_concurrent_downloads),
            "Simultaneous downloads must be 1–10.",
        )?;
        check(
            self.speed_limit_kbps <= 1_000_000,
            "Speed limit is too high.",
        )?;
        check(
            (5..=300).contains(&self.connection_timeout_secs),
            "Timeout must be 5–300 seconds.",
        )?;
        check(self.retry_attempts <= 20, "Retry attempts must be 0–20.")?;
        check(
            self.retry_delay_secs <= 120,
            "Retry delay must be 0–120 seconds.",
        )?;
        check(
            one_of(
                &self.default_video_quality,
                &["best", "1080p", "720p", "480p", "360p"],
            ),
            "Invalid video quality.",
        )?;
        check(
            one_of(&self.default_video_container, &["mp4", "mkv", "webm"]),
            "Invalid video format.",
        )?;
        check(
            one_of(
                &self.default_audio_quality,
                &["best", "320k", "192k", "128k"],
            ),
            "Invalid audio quality.",
        )?;
        check(
            one_of(&self.default_audio_container, &["mp3", "m4a", "wav"]),
            "Invalid audio format.",
        )?;
        let template = self.filename_template.trim();
        check(
            !template.is_empty() && !template.contains(['/', '\\']),
            "Invalid file name template.",
        )?;
        let proxy = self.proxy.trim().to_lowercase();
        check(
            proxy.is_empty()
                || ["http://", "https://", "socks5://", "socks5h://"]
                    .iter()
                    .any(|p| proxy.starts_with(p) && proxy.len() > p.len()),
            "Proxy must start with http://, https:// or socks5://.",
        )?;
        Ok(())
    }

    /// Applies a partial JSON object on top of these settings.
    pub fn merged(&self, patch: serde_json::Value) -> AppResult<Settings> {
        let mut value = serde_json::to_value(self)?;
        let (Some(target), serde_json::Value::Object(patch)) = (value.as_object_mut(), patch)
        else {
            return Err(AppError::unknown("Settings update must be an object."));
        };
        for (k, v) in patch {
            if target.contains_key(&k) {
                target.insert(k, v);
            }
        }
        let next: Settings = serde_json::from_value(value)
            .map_err(|e| AppError::unknown(format!("Invalid setting: {e}")))?;
        next.validate()?;
        Ok(next)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn defaults_are_valid() {
        Settings::default().validate().unwrap();
    }

    #[test]
    fn merges_known_fields_and_validates() {
        let s = Settings::default()
            .merged(json!({ "maxConcurrentDownloads": 5, "closeBehavior": "quit", "bogus": 1 }))
            .unwrap();
        assert_eq!(s.max_concurrent_downloads, 5);
        assert_eq!(s.close_behavior, CloseBehavior::Quit);
        assert!(
            Settings::default()
                .merged(json!({ "maxConcurrentDownloads": 0 }))
                .is_err()
        );
        assert!(
            Settings::default()
                .merged(json!({ "filenameTemplate": "../x" }))
                .is_err()
        );
        assert!(
            Settings::default()
                .merged(json!({ "proxy": "localhost:8080" }))
                .is_err()
        );
        assert!(Settings::default().merged(json!({ "theme": 3 })).is_err());
    }

    #[test]
    fn missing_fields_use_defaults() {
        let s: Settings = serde_json::from_value(json!({ "theme": "dark" })).unwrap();
        assert_eq!(s.theme, "dark");
        assert_eq!(s.max_concurrent_downloads, 3);
    }
}
