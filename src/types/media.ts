/** One stream variant as reported by the extractor (yt-dlp `formats[]`), normalised by the backend. */
export interface SourceFormat {
  id: string
  ext: string
  /** null when the format has no video stream. */
  vcodec: string | null
  /** null when the format has no audio stream. */
  acodec: string | null
  width: number | null
  height: number | null
  fps: number | null
  /** Audio bitrate in kbps. */
  abr: number | null
  /** Total bitrate in kbps. */
  tbr: number | null
  filesize: number | null
  /** True when `filesize` is the extractor's estimate rather than an exact size. */
  filesizeApprox: boolean
}

export interface MediaInfo {
  id: string
  title: string
  thumbnail: string | null
  sourceUrl: string
  /** Human name of the site, e.g. "YouTube". */
  sourceName: string
  /** Seconds. */
  duration: number | null
  creator: string | null
  formats: SourceFormat[]
}

export type MediaKind = 'video' | 'audio'
export type VideoContainer = 'mp4' | 'mkv' | 'webm'
export type AudioContainer = 'mp3' | 'm4a' | 'wav'
export type Container = VideoContainer | AudioContainer

export type VideoQuality = 'best' | '1080p' | '720p' | '480p' | '360p'
export type AudioQuality = 'best' | '320k' | '192k' | '128k'

/**
 * How the output is produced from the source:
 * - native: the source already is this container, downloaded as-is
 * - remux: streams are copied into a new container, no quality loss
 * - convert: audio is re-encoded
 */
export type Delivery = 'native' | 'remux' | 'convert'

interface DownloadOptionBase {
  /** Stable key, e.g. `video:1080p:mp4`. */
  key: string
  /** yt-dlp format selector built from real format ids, e.g. `137+140`. */
  formatSelector: string
  delivery: Delivery
  requiresMerge: boolean
  estimatedBytes: number | null
  /** True when the size is an estimate (approximate source sizes or a conversion). */
  estimateIsApprox: boolean
}

export interface VideoDownloadOption extends DownloadOptionBase {
  kind: 'video'
  quality: VideoQuality
  container: VideoContainer
  /** Actual resolution picked, e.g. 1080. */
  resolution: number | null
}

export interface AudioDownloadOption extends DownloadOptionBase {
  kind: 'audio'
  quality: AudioQuality
  container: AudioContainer
  /** Target bitrate for conversions, kbps; null keeps the source. */
  audioBitrate: number | null
}

export type DownloadOption = VideoDownloadOption | AudioDownloadOption
