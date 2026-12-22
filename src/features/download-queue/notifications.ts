import { services } from '@/services'
import { usePreferencesStore } from '@/stores/preferences.store'
import type { DownloadTask } from '@/types/download'

/** Desktop notification when a download finishes or fails (if enabled in settings). */
export function notifyStatusChange(previous: DownloadTask | undefined, task: DownloadTask): void {
  if (!previous || previous.status === task.status) return
  if (!usePreferencesStore.getState().settings?.notifications) return

  const title = task.request.title
  if (task.status === 'completed') void services.system.notify('Download complete', title)
  else if (task.status === 'failed' && task.error?.code === 'interrupted') void services.system.notify('Download interrupted', title)
  else if (task.status === 'failed') void services.system.notify('Download failed', `${title}: ${task.error?.message ?? 'Unknown error'}`)
}
