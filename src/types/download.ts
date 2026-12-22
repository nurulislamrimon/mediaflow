import type { AppError } from './errors'
import type { AudioQuality, Container, Delivery, MediaKind, VideoQuality } from './media'

export interface SubtitleOptions {
  enabled: boolean
  /** yt-dlp language codes, e.g. ["en"]; ["all"] for every language. */
  languages: string[]
  /** Embed into the file instead of writing side files (mp4/mkv/webm only). */
  embed: boolean
}

/** Everything the backend needs to run one download. Sent once, stored with the task. */
export interface DownloadRequest {
  url: string
  title: string
  thumbnail: string | null
  sourceName: string
  creator: string | null
  duration: number | null
  kind: MediaKind
  quality: VideoQuality | AudioQuality
  container: Container
  delivery: Delivery
  formatSelector: string
  audioBitrate: number | null
  expectedBytes: number | null
  outputDir: string
  /** Without extension; null uses the filename template from settings. */
  filename: string | null
  subtitles: SubtitleOptions
  embedMetadata: boolean
  embedThumbnail: boolean
}

export type DownloadStatus = 'queued' | 'downloading' | 'paused' | 'completed' | 'failed' | 'cancelled'

export type DownloadPhase = 'video' | 'audio' | 'processing'

export interface DownloadTask {
  id: string
  request: DownloadRequest
  status: DownloadStatus
  phase: DownloadPhase | null
  /** 0..1 */
  progress: number
  downloadedBytes: number
  totalBytes: number | null
  /** Bytes per second. */
  speed: number | null
  /** Seconds remaining. */
  eta: number | null
  /** Queue order; lower runs first. */
  position: number
  createdAt: number
  startedAt: number | null
  completedAt: number | null
  filePath: string | null
  /** Final size on disk once completed. */
  fileSize: number | null
  /** Whether filePath still exists; checked by the backend when listing. */
  fileExists: boolean
  error: AppError | null
  /** Average speed of the last run, bytes per second. */
  averageSpeed: number | null
  peakSpeed: number | null
}

export const ACTIVE_STATUSES: readonly DownloadStatus[] = ['downloading', 'queued', 'paused']
