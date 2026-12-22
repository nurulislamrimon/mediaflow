import type { DownloadStatus, DownloadTask } from '@/types/download'

export type DownloadAction = 'pause' | 'resume' | 'cancel' | 'retry' | 'openFile' | 'openFolder' | 'remove'

/** Which user actions are valid in each status. Single source of truth for UI and services. */
const ALLOWED: Record<DownloadStatus, readonly DownloadAction[]> = {
  queued: ['pause', 'cancel', 'remove'],
  downloading: ['pause', 'cancel'],
  paused: ['resume', 'cancel', 'remove'],
  completed: ['openFile', 'openFolder', 'remove'],
  failed: ['retry', 'remove'],
  cancelled: ['retry', 'remove'],
}

export function canPerform(task: Pick<DownloadTask, 'status' | 'fileExists'>, action: DownloadAction): boolean {
  if (!ALLOWED[task.status].includes(action)) return false
  if (action === 'openFile' || action === 'openFolder') return task.fileExists
  return true
}

/** Target status after an action, or null if the action is not allowed. */
export function nextStatus(status: DownloadStatus, action: 'pause' | 'resume' | 'cancel' | 'retry'): DownloadStatus | null {
  if (!ALLOWED[status].includes(action)) return null
  return { pause: 'paused', resume: 'queued', cancel: 'cancelled', retry: 'queued' }[action] as DownloadStatus
}

export const isFinished = (s: DownloadStatus) => s === 'completed' || s === 'failed' || s === 'cancelled'
