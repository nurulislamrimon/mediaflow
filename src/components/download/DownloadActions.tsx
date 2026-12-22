import { CirclePause, CirclePlay, FileVideo, FolderOpen, Info, RotateCcw, Trash2, X, type LucideIcon } from 'lucide-react'
import { canPerform, type DownloadAction } from '@/features/download-queue/transitions'
import { useDownloadActions } from '@/features/download-queue/useDownloadActions'
import { useUiStore } from '@/stores/ui.store'
import type { DownloadTask } from '@/types/download'
import { cn } from '@/utils/cn'

const ACTIONS: ReadonlyArray<{ action: DownloadAction; label: string; icon: LucideIcon; danger?: boolean }> = [
  { action: 'pause', label: 'Pause', icon: CirclePause },
  { action: 'resume', label: 'Resume', icon: CirclePlay },
  { action: 'retry', label: 'Retry', icon: RotateCcw },
  { action: 'openFile', label: 'Open file', icon: FileVideo },
  { action: 'openFolder', label: 'Show in folder', icon: FolderOpen },
  { action: 'cancel', label: 'Cancel', icon: X, danger: true },
  { action: 'remove', label: 'Remove', icon: Trash2, danger: true },
]

export function DownloadActions({ task }: { task: DownloadTask }) {
  const actions = useDownloadActions()
  const showDetails = useUiStore((s) => s.showDetails)
  const iconButton = 'flex size-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-hover'

  return (
    <div className="flex items-center gap-0.5">
      {ACTIONS.filter((a) => canPerform(task, a.action)).map(({ action, label, icon: Icon, danger }) => (
        <button
          key={action}
          type="button"
          title={label}
          aria-label={`${label}: ${task.request.title}`}
          onClick={() => void actions[action](task)}
          className={cn(iconButton, danger ? 'hover:text-danger' : 'hover:text-heading')}
        >
          <Icon className="size-4" aria-hidden />
        </button>
      ))}
      <button type="button" title="Details" aria-label={`Details: ${task.request.title}`} onClick={() => showDetails(task.id)} className={cn(iconButton, 'hover:text-heading')}>
        <Info className="size-4" aria-hidden />
      </button>
    </div>
  )
}
