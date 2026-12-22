//! Media analysis: runs `yt-dlp -J` and normalises the result into `MediaInfo`.

use std::time::Duration;

use serde_json::Value;

use crate::engine::{Engine, tool_command};
use crate::error::{AppError, AppResult, ErrorCode, classify_tool_error};
use crate::models::{MediaInfo, SourceFormat};
use crate::settings::Settings;

pub fn validate_url(url: &str) -> AppResult<&str> {
    let url = url.trim();
    let ok = (url.starts_with("https://") || url.starts_with("http://"))
        && url.len() > 10
        && !url.chars().any(char::is_whitespace);
    if ok {
        Ok(url)
    } else {
        Err(AppError::new(
            ErrorCode::InvalidUrl,
            "Only http and https links are supported.",
        ))
    }
}

/// Network flags shared by analysis and downloads.
pub fn network_args(settings: &Settings) -> Vec<String> {
    let mut args = vec![
        "--socket-timeout".into(),
        settings.connection_timeout_secs.to_string(),
        "--retries".into(),
        settings.retry_attempts.to_string(),
        "--fragment-retries".into(),
        settings.retry_attempts.to_string(),
        "--retry-sleep".into(),
        settings.retry_delay_secs.to_string(),
    ];
    if !settings.proxy.trim().is_empty() {
        args.extend(["--proxy".into(), settings.proxy.trim().into()]);
    }
    args
}

pub async fn analyze(engine: &Engine, settings: &Settings, url: &str) -> AppResult<MediaInfo> {
    let url = validate_url(url)?;
    engine.ensure_ready()?;
    let mut cmd = tool_command(&engine.ytdlp());
    cmd.args([
        "--ignore-config",
        "--dump-single-json",
        "--no-playlist",
        "--no-warnings",
        "--no-colors",
    ])
    .args(network_args(settings))
    .arg("--")
    .arg(url);

    let output = tokio::time::timeout(Duration::from_secs(120), cmd.output())
        .await
        .map_err(|_| AppError::new(ErrorCode::Network, "Analyzing the link took too long."))??;
    if !output.status.success() {
        return Err(classify_tool_error(&String::from_utf8_lossy(
            &output.stderr,
        )));
    }
    let json: Value = serde_json::from_slice(&output.stdout)?;
    parse_info(&json, url)
}

fn str_of(v: &Value, key: &str) -> Option<String> {
    v.get(key)
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
}

fn num(v: &Value, key: &str) -> Option<f64> {
    v.get(key)
        .and_then(Value::as_f64)
        .filter(|n| n.is_finite() && *n > 0.0)
}

const VIDEO_EXTS: &[&str] = &[
    "mp4", "webm", "mkv", "mov", "flv", "m4v", "3gp", "avi", "ts",
];

/// yt-dlp uses "none" for "no stream" and omits the field when unknown. Unknown audio is
/// assumed present (most direct files are muxed); unknown video only for video-like files.
fn parse_format(f: &Value) -> Option<SourceFormat> {
    if f.get("has_drm").and_then(Value::as_bool) == Some(true) {
        return None;
    }
    let ext = str_of(f, "ext").unwrap_or_default();
    let id = str_of(f, "format_id")?;
    // Storyboard images, and YouTube's dynamic-range-compressed audio duplicates (lower
    // fidelity than the normal stream with the same bitrate, and often refused without a JS runtime).
    if ext == "mhtml" || id.ends_with("-drc") {
        return None;
    }
    let audio_only = str_of(f, "resolution").as_deref() == Some("audio only");
    let width = num(f, "width").map(|n| n as u32);
    let height = num(f, "height").map(|n| n as u32);
    let vcodec = match str_of(f, "vcodec").as_deref() {
        Some("none") => None,
        Some(c) => Some(c.to_string()),
        None if !audio_only && (height.is_some() || VIDEO_EXTS.contains(&ext.as_str())) => {
            Some("unknown".into())
        }
        None => None,
    };
    let acodec = match str_of(f, "acodec").as_deref() {
        Some("none") => None,
        Some(c) => Some(c.to_string()),
        None => Some("unknown".into()),
    };
    if vcodec.is_none() && acodec.is_none() {
        return None;
    }
    let exact = num(f, "filesize");
    Some(SourceFormat {
        id,
        ext,
        vcodec,
        acodec,
        width,
        height,
        fps: num(f, "fps"),
        abr: num(f, "abr"),
        tbr: num(f, "tbr"),
        filesize: exact
            .or_else(|| num(f, "filesize_approx"))
            .map(|n| n as u64),
        filesize_approx: exact.is_none(),
    })
}

fn pretty_source(info: &Value) -> String {
    let key = str_of(info, "extractor_key").unwrap_or_default();
    match key.as_str() {
        "Youtube" | "YoutubeTab" => "YouTube".into(),
        "Soundcloud" => "SoundCloud".into(),
        "Twitter" => "X (Twitter)".into(),
        "TikTok" => "TikTok".into(),
        "Generic" | "" => str_of(info, "webpage_url_domain").unwrap_or_else(|| "Web".into()),
        other => other.to_string(),
    }
}

pub fn parse_info(info: &Value, requested_url: &str) -> AppResult<MediaInfo> {
    if str_of(info, "_type").as_deref() == Some("playlist") {
        return Err(AppError::new(
            ErrorCode::PlaylistUnsupported,
            "This link is a playlist or channel.",
        ));
    }
    let raw: Vec<&Value> = match info.get("formats").and_then(Value::as_array) {
        Some(list) => list.iter().collect(),
        None => vec![info], // single-format extractors describe the file at the top level
    };
    let formats: Vec<SourceFormat> = raw.iter().filter_map(|f| parse_format(f)).collect();
    if formats.is_empty()
        && raw
            .iter()
            .any(|f| f.get("has_drm").and_then(Value::as_bool) == Some(true))
    {
        return Err(AppError::new(
            ErrorCode::DrmProtected,
            "This media is DRM-protected.",
        ));
    }
    Ok(MediaInfo {
        id: str_of(info, "id").unwrap_or_else(|| requested_url.to_string()),
        title: str_of(info, "title").unwrap_or_else(|| "Untitled".into()),
        thumbnail: str_of(info, "thumbnail").filter(|t| t.starts_with("https://")),
        source_url: str_of(info, "webpage_url").unwrap_or_else(|| requested_url.to_string()),
        source_name: pretty_source(info),
        duration: num(info, "duration"),
        creator: str_of(info, "uploader")
            .or_else(|| str_of(info, "channel"))
            .or_else(|| str_of(info, "creator"))
            .or_else(|| str_of(info, "artist")),
        formats,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn normalises_formats() {
        let info = json!({
            "id": "abc", "title": "Clip", "extractor_key": "Youtube", "webpage_url": "https://www.youtube.com/watch?v=abc",
            "duration": 61.0, "uploader": "Me", "thumbnail": "https://i.ytimg.com/x.jpg",
            "formats": [
                { "format_id": "sb0", "ext": "mhtml", "vcodec": "none", "acodec": "none" },
                { "format_id": "140", "ext": "m4a", "vcodec": "none", "acodec": "mp4a.40.2", "abr": 129.5, "filesize": 1000 },
                { "format_id": "137", "ext": "mp4", "vcodec": "avc1", "acodec": "none", "width": 1920, "height": 1080, "filesize_approx": 5000 },
                { "format_id": "drm", "ext": "mp4", "vcodec": "avc1", "has_drm": true },
                { "format_id": "140-drc", "ext": "m4a", "vcodec": "none", "acodec": "mp4a.40.2", "abr": 129.5 },
                { "format_id": "233", "ext": "mp4", "resolution": "audio only", "protocol": "m3u8_native" }
            ]
        });
        let m = parse_info(&info, "https://youtu.be/abc").unwrap();
        assert_eq!(m.source_name, "YouTube");
        assert_eq!(m.creator.as_deref(), Some("Me"));
        assert_eq!(
            m.formats.iter().map(|f| f.id.as_str()).collect::<Vec<_>>(),
            ["140", "137", "233"]
        );
        assert_eq!(m.formats[2].vcodec, None); // "audio only" despite the mp4 extension
        assert_eq!(m.formats[0].vcodec, None);
        assert_eq!(m.formats[1].filesize, Some(5000));
        assert!(m.formats[1].filesize_approx);
        assert!(!m.formats[0].filesize_approx);
    }

    #[test]
    fn handles_single_file_and_playlists_and_drm() {
        let single = json!({ "id": "f", "title": "File", "ext": "mp4", "format_id": "0", "extractor_key": "Generic", "webpage_url_domain": "example.com" });
        let m = parse_info(&single, "https://example.com/f.mp4").unwrap();
        assert_eq!(m.source_name, "example.com");
        assert_eq!(m.formats.len(), 1);
        assert!(m.formats[0].vcodec.is_some() && m.formats[0].acodec.is_some());

        let playlist = json!({ "_type": "playlist", "entries": [] });
        assert_eq!(
            parse_info(&playlist, "https://x.com").unwrap_err().code,
            ErrorCode::PlaylistUnsupported
        );

        let drm =
            json!({ "id": "d", "formats": [{ "format_id": "1", "ext": "mp4", "has_drm": true }] });
        assert_eq!(
            parse_info(&drm, "https://x.com").unwrap_err().code,
            ErrorCode::DrmProtected
        );
    }

    #[test]
    fn validates_urls() {
        assert!(validate_url("https://example.com/a").is_ok());
        assert!(validate_url("file:///etc/passwd").is_err());
        assert!(validate_url("https://a b.com/x").is_err());
    }
}
