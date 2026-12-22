import { listen } from '@tauri-apps/api/event'
import { readText } from '@tauri-apps/plugin-clipboard-manager'
import { open } from '@tauri-apps/plugin-dialog'
import { isPermissionGranted, requestPermission, sendNotification } from '@tauri-apps/plugin-notification'
import { disable as disableAutostart, enable as enableAutostart } from '@tauri-apps/plugin-autostart'
import type { DownloadTask } from '@/types/download'
import type { EngineStatus } from '@/types/engine'
import type { MediaInfo } from '@/types/media'
import type { Settings } from '@/types/settings'
import type { DownloadEvent, Services } from '../types'
import { invoke } from './invoke'

/** Event name emitted by src-tauri/src/downloads.rs. */
export const DOWNLOAD_EVENT = 'downloads://event'

export function createTauriServices(): Services {
  return {
    analysis: {
      analyzeUrl: (url) => invoke<MediaInfo>('analyze_url', { url }),
    },
    downloads: {
      list: () => invoke<DownloadTask[]>('list_downloads'),
      create: (request, priority) => invoke<DownloadTask>('create_download', { request, priority }),
      pause: (id) => invoke('pause_download', { id }),
      resume: (id) => invoke('resume_download', { id }),
      cancel: (id) => invoke('cancel_download', { id }),
      retry: (id) => invoke('retry_download', { id }),
      remove: (id, deleteFile) => invoke('remove_download', { id, deleteFile }),
      pauseAll: () => invoke('pause_all'),
      resumeAll: () => invoke('resume_all'),
      reorder: (ids) => invoke('reorder_downloads', { ids }),
      subscribe(listener) {
        const unlisten = listen<DownloadEvent>(DOWNLOAD_EVENT, (e) => listener(e.payload))
        return () => void unlisten.then((off) => off())
      },
    },
    settings: {
      get: () => invoke<Settings>('get_settings'),
      update: (patch) => invoke<Settings>('update_settings', { patch }),
      reset: () => invoke<Settings>('reset_settings'),
    },
    system: {
      openFile: (taskId) => invoke('open_download_file', { id: taskId }),
      revealFile: (taskId) => invoke('reveal_download_file', { id: taskId }),
      openDirectory: (dir) => invoke('open_app_directory', { dir }),
      async pickDirectory(current) {
        const picked = await open({ directory: true, defaultPath: current || undefined, title: 'Choose download folder' })
        return typeof picked === 'string' ? picked : null
      },
      async readClipboardText() {
        try {
          return await readText()
        } catch {
          return null // empty or non-text clipboard
        }
      },
      async notify(title, body) {
        let granted = await isPermissionGranted()
        if (!granted) granted = (await requestPermission()) === 'granted'
        if (granted) sendNotification({ title, body })
      },
      setLaunchOnStartup: (enabled) => (enabled ? enableAutostart() : disableAutostart()),
      openReleasesPage: () => invoke('open_releases_page'),
      clearCache: () => invoke<number>('clear_cache'),
      quit: () => invoke('quit_app'),
    },
    engine: {
      getStatus: () => invoke<EngineStatus>('engine_status'),
      update: () => invoke<EngineStatus>('update_engine'),
    },
  }
}
