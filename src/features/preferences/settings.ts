import { SETTINGS_LIMITS, type Settings } from '@/types/settings'

/** Mirrors `Settings::default()` in src-tauri/src/settings.rs; the backend is authoritative. */
export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  language: 'en',
  launchOnStartup: false,
  closeBehavior: 'tray',
  notifications: true,
  clipboardMonitoring: false,
  downloadDir: '',
  maxConcurrentDownloads: 3,
  defaultVideoQuality: 'best',
  defaultVideoContainer: 'mp4',
  defaultAudioQuality: 'best',
  defaultAudioContainer: 'mp3',
  filenameTemplate: '%(title)s',
  overwrite: 'skip',
  embedMetadata: true,
  embedThumbnail: true,
  speedLimitKbps: 0,
  connectionTimeoutSecs: 30,
  retryAttempts: 5,
  retryDelaySecs: 3,
  proxy: '',
}

export type SettingsErrors = Partial<Record<keyof Settings, string>>

export function validateSettings(s: Settings): SettingsErrors {
  const errors: SettingsErrors = {}
  for (const [key, { min, max }] of Object.entries(SETTINGS_LIMITS) as Array<[keyof typeof SETTINGS_LIMITS, { min: number; max: number }]>) {
    const v = s[key]
    if (!Number.isInteger(v) || v < min || v > max) errors[key] = `Enter a whole number from ${min} to ${max}.`
  }
  if (!s.filenameTemplate.trim()) errors.filenameTemplate = 'The filename template can’t be empty.'
  else if (/[\\/]/.test(s.filenameTemplate)) errors.filenameTemplate = 'Use a name only; folders aren’t allowed here.'
  if (s.proxy.trim() && !/^(https?|socks5h?):\/\/[^\s/]+/i.test(s.proxy.trim())) {
    errors.proxy = 'Use http://, https:// or socks5:// followed by host:port.'
  }
  return errors
}
