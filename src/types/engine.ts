export type EngineState = 'checking' | 'ready' | 'unavailable'

export interface EngineStatus {
  state: EngineState
  /** Short human label for the sidebar. */
  label: string
  mode: 'mock' | 'native'
  ytDlpVersion: string | null
  ffmpegVersion: string | null
  /** Directory holding the working copies of yt-dlp/FFmpeg. */
  binDir: string | null
  tempDir: string | null
  logsDir: string | null
  error: string | null
}
