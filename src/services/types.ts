import type { DownloadRequest, DownloadTask } from '@/types/download'
import type { EngineStatus } from '@/types/engine'
import type { MediaInfo } from '@/types/media'
import type { Settings } from '@/types/settings'

/**
 * Service contracts. UI and stores depend only on these; `services/index.ts` picks the
 * Tauri implementation in the desktop app and the mock in tests / plain-browser dev.
 * All methods reject with an `AppError`.
 */

export interface MediaAnalysisService {
  analyzeUrl(url: string): Promise<MediaInfo>
}

export type DownloadEvent = { type: 'updated'; task: DownloadTask } | { type: 'removed'; id: string }

export interface DownloadService {
  list(): Promise<DownloadTask[]>
  /** `priority` puts the task at the front of the queue ("Download now"). */
  create(request: DownloadRequest, priority: boolean): Promise<DownloadTask>
  pause(id: string): Promise<void>
  resume(id: string): Promise<void>
  cancel(id: string): Promise<void>
  retry(id: string): Promise<void>
  /** Removes the record; deletes the downloaded file too when `deleteFile` is set. */
  remove(id: string, deleteFile: boolean): Promise<void>
  pauseAll(): Promise<void>
  resumeAll(): Promise<void>
  /** New order for queued/paused tasks, by id. */
  reorder(ids: string[]): Promise<void>
  subscribe(listener: (event: DownloadEvent) => void): () => void
}

export interface SettingsService {
  get(): Promise<Settings>
  update(patch: Partial<Settings>): Promise<Settings>
  reset(): Promise<Settings>
}

export type AppDirectory = 'downloads' | 'temp' | 'logs'

export interface SystemService {
  openFile(taskId: string): Promise<void>
  revealFile(taskId: string): Promise<void>
  openDirectory(dir: AppDirectory): Promise<void>
  pickDirectory(current: string): Promise<string | null>
  readClipboardText(): Promise<string | null>
  notify(title: string, body: string): Promise<void>
  setLaunchOnStartup(enabled: boolean): Promise<void>
  openReleasesPage(): Promise<void>
  /** Deletes leftover temp files; resolves with bytes freed. */
  clearCache(): Promise<number>
  quit(): Promise<void>
}

export interface EngineService {
  getStatus(): Promise<EngineStatus>
  /** Updates yt-dlp to the latest stable release. */
  update(): Promise<EngineStatus>
}

export interface Services {
  analysis: MediaAnalysisService
  downloads: DownloadService
  settings: SettingsService
  system: SystemService
  engine: EngineService
}
