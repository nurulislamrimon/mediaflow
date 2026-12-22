import type { DownloadStatus } from '@/types/download'
import { cn } from '@/utils/cn'
import { STATUS_LABEL } from '@/utils/labels'

const tones: Record<DownloadStatus, string> = {
  downloading: 'bg-primary-soft text-primary-strong dark:text-primary',
  queued: 'bg-surface-hover text-muted',
  paused: 'bg-accent-soft text-accent',
  completed: 'bg-success-soft text-success',
  failed: 'bg-danger-soft text-danger',
  cancelled: 'bg-surface-hover text-muted',
}

export function StatusBadge({ status }: { status: DownloadStatus }) {
  return <span className={cn('inline-flex h-5 items-center rounded-md px-1.5 text-xs font-medium', tones[status])}>{STATUS_LABEL[status]}</span>
}
