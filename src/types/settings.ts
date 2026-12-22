import type { AudioContainer, AudioQuality, VideoContainer, VideoQuality } from './media'

export type ThemePreference = 'light' | 'dark' | 'system'

export interface Settings {
  // General
  theme: ThemePreference
  language: 'en'
  launchOnStartup: boolean
  closeBehavior: 'tray' | 'quit'
  notifications: boolean
  clipboardMonitoring: boolean
  // Downloads
  downloadDir: string
  maxConcurrentDownloads: number
  defaultVideoQuality: VideoQuality
  defaultVideoContainer: VideoContainer
  defaultAudioQuality: AudioQuality
  defaultAudioContainer: AudioContainer
  filenameTemplate: string
  overwrite: 'skip' | 'overwrite'
  embedMetadata: boolean
  embedThumbnail: boolean
  // Network
  speedLimitKbps: number
  connectionTimeoutSecs: number
  retryAttempts: number
  retryDelaySecs: number
  proxy: string
}

export const SETTINGS_LIMITS = {
  maxConcurrentDownloads: { min: 1, max: 10 },
  speedLimitKbps: { min: 0, max: 1_000_000 },
  connectionTimeoutSecs: { min: 5, max: 300 },
  retryAttempts: { min: 0, max: 20 },
  retryDelaySecs: { min: 0, max: 120 },
} as const
