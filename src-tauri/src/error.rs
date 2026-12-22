use serde::{Deserialize, Serialize};

/// Mirrors `AppErrorCode` in src/types/errors.ts.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ErrorCode {
    InvalidUrl,
    UnsupportedSource,
    PlaylistUnsupported,
    Network,
    Unavailable,
    DrmProtected,
    InsufficientStorage,
    PermissionDenied,
    UnsupportedFormat,
    Interrupted,
    FileMissing,
    EngineMissing,
    Unknown,
}

/// Error returned by every command; serialised as `{ code, message, detail }`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppError {
    pub code: ErrorCode,
    pub message: String,
    pub detail: Option<String>,
}

pub type AppResult<T> = Result<T, AppError>;

impl AppError {
    pub fn new(code: ErrorCode, message: impl Into<String>) -> Self {
        Self {
            code,
            message: message.into(),
            detail: None,
        }
    }

    pub fn unknown(message: impl Into<String>) -> Self {
        Self::new(ErrorCode::Unknown, message)
    }

    pub fn with_detail(mut self, detail: impl Into<String>) -> Self {
        self.detail = Some(detail.into());
        self
    }
}

impl std::fmt::Display for AppError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{:?}: {}", self.code, self.message)
    }
}

impl std::error::Error for AppError {}

impl From<rusqlite::Error> for AppError {
    fn from(e: rusqlite::Error) -> Self {
        log::error!("database error: {e}");
        Self::unknown("The local database couldn’t be accessed.").with_detail(e.to_string())
    }
}

impl From<std::io::Error> for AppError {
    fn from(e: std::io::Error) -> Self {
        use std::io::ErrorKind::*;
        let code = match e.kind() {
            PermissionDenied | ReadOnlyFilesystem => ErrorCode::PermissionDenied,
            StorageFull | QuotaExceeded => ErrorCode::InsufficientStorage,
            NotFound => ErrorCode::FileMissing,
            _ => ErrorCode::Unknown,
        };
        Self::new(code, e.to_string())
    }
}

impl From<serde_json::Error> for AppError {
    fn from(e: serde_json::Error) -> Self {
        Self::unknown("Unexpected data format.").with_detail(e.to_string())
    }
}

impl From<tauri::Error> for AppError {
    fn from(e: tauri::Error) -> Self {
        Self::unknown(e.to_string())
    }
}

/// Keeps the tail of tool output for the "technical details" view.
pub fn tail(text: &str, max: usize) -> String {
    if text.len() <= max {
        return text.to_string();
    }
    let mut start = text.len() - max;
    while !text.is_char_boundary(start) {
        start += 1;
    }
    text[start..].to_string()
}

/// Maps yt-dlp/FFmpeg stderr to a user-facing error.
pub fn classify_tool_error(stderr: &str) -> AppError {
    let message = stderr
        .lines()
        .rev()
        .find_map(|l| l.trim().strip_prefix("ERROR:").map(str::trim))
        .or_else(|| stderr.lines().rev().map(str::trim).find(|l| !l.is_empty()))
        .unwrap_or("The download tool stopped unexpectedly.");
    // Drop the "[extractor] id: " prefix yt-dlp puts on most errors.
    let message = match message.strip_prefix('[').and_then(|m| m.split_once(']')) {
        Some((_, rest)) => match rest.trim_start().split_once(": ") {
            Some((id, msg)) if !id.contains(' ') => msg,
            _ => rest.trim_start(),
        },
        None => message,
    };
    let message: String = message.chars().take(300).collect();
    let lower = stderr.to_lowercase();
    let has = |needles: &[&str]| needles.iter().any(|n| lower.contains(n));

    let code = if has(&["unsupported url"]) {
        ErrorCode::UnsupportedSource
    } else if has(&["drm"]) {
        ErrorCode::DrmProtected
    } else if has(&["no space left", "not enough space", "disk full", "errno 28"]) {
        ErrorCode::InsufficientStorage
    } else if has(&[
        "permission denied",
        "access is denied",
        "errno 13",
        "read-only file system",
    ]) {
        ErrorCode::PermissionDenied
    } else if has(&[
        "requested format is not available",
        "requested format not available",
    ]) {
        ErrorCode::UnsupportedFormat
    } else if has(&[
        "private video",
        "video unavailable",
        "is unavailable",
        "has been removed",
        "not available in your country",
        "sign in to confirm",
        "members-only",
        "http error 404",
        "http error 403",
        "this content isn",
        "account has been terminated",
    ]) {
        ErrorCode::Unavailable
    } else if has(&[
        "unable to download webpage",
        "timed out",
        "timeout",
        "getaddrinfo",
        "name resolution",
        "network is unreachable",
        "connection reset",
        "connection refused",
        "connection aborted",
        "ssl",
        "temporary failure",
        "http error 5",
        "proxy",
        "unable to connect",
        "failed to resolve",
    ]) {
        ErrorCode::Network
    } else {
        ErrorCode::Unknown
    };
    AppError::new(code, message).with_detail(tail(stderr, 4000))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn classifies_common_failures() {
        let cases = [
            (
                "ERROR: Unsupported URL: https://example.com/",
                ErrorCode::UnsupportedSource,
            ),
            (
                "ERROR: [youtube] abc: Private video. Sign in if you've been granted access",
                ErrorCode::Unavailable,
            ),
            (
                "ERROR: [youtube] abc: Video unavailable",
                ErrorCode::Unavailable,
            ),
            (
                "ERROR: [generic] Unable to download webpage: <urlopen error [Errno 11001] getaddrinfo failed>",
                ErrorCode::Network,
            ),
            (
                "ERROR: unable to write data: [Errno 28] No space left on device",
                ErrorCode::InsufficientStorage,
            ),
            (
                "ERROR: unable to open for writing: [Errno 13] Permission denied: '/x'",
                ErrorCode::PermissionDenied,
            ),
            (
                "ERROR: [youtube] abc: Requested format is not available",
                ErrorCode::UnsupportedFormat,
            ),
            (
                "ERROR: [Foo] abc: This video is DRM protected",
                ErrorCode::DrmProtected,
            ),
            ("something odd", ErrorCode::Unknown),
        ];
        for (stderr, code) in cases {
            assert_eq!(classify_tool_error(stderr).code, code, "{stderr}");
        }
    }

    #[test]
    fn extracts_a_clean_message() {
        let e = classify_tool_error("WARNING: x\nERROR: [youtube] abc123: Video unavailable\n");
        assert_eq!(e.message, "Video unavailable");
        assert!(e.detail.unwrap().contains("WARNING: x"));
    }

    #[test]
    fn tail_respects_char_boundaries() {
        assert_eq!(tail("héllo", 4), "llo");
        assert_eq!(tail("abc", 10), "abc");
    }
}
