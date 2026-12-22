import { CircleAlert, GripVertical } from 'lucide-react'
import { memo, type DragEvent } from 'react'
import { Thumbnail } from '@/components/common/Thumbnail'
import { ERROR_COPY } from '@/features/errors/errorCopy'
import type { DownloadTask } from '@/types/download'
import { cn } from '@/utils/cn'
import { formatBytes, formatEta, formatPercent, formatSpeed } from '@/utils/format'
import { requestSummary } from '@/utils/labels'
import { ProgressBar } from '@/components/common/ProgressBar'
import { DownloadActions } from './DownloadActions'
import { StatusBadge } from './StatusBadge'

const PHASE_LABEL = { video: 'Video stream', audio: 'Audio stream', processing: 'Processing with FFmpeg…' } as const

export interface DragHandlers {
  draggable: boolean
  onDragStart: (e: DragEvent) => void
  onDragOver: (e: DragEvent) => void
  onDrop: (e: DragEvent) => void
  onDragEnd: () => void
  isDragging: boolean
  /** Keyboard alternative to dragging. */
  onMove: (delta: -1 | 1) => void
}

function ProgressLine({ task }: { task: DownloadTask }) {
  const { status } = task
  if (status === 'completed') return <p className="text-xs text-muted">{formatBytes(task.fileSize ?? task.totalBytes)}</p>
  if (status === 'failed' && task.error) {
    return (
      <p className="flex items-center gap-1.5 text-xs text-danger">
        <CircleAlert className="size-3.5 shrink-0" aria-hidden />
        <span className="truncate">
          {ERROR_COPY[task.error.code].title}: {task.error.message}
        </span>
      </p>
    )
  }
  if (status === 'cancelled') return <p className="text-xs text-muted">Cancelled</p>

  const processing = task.phase === 'processing'
  const size = task.totalBytes ? `${formatBytes(task.downloadedBytes)} of ${formatBytes(task.totalBytes)}` : formatBytes(task.downloadedBytes)
  const eta = formatEta(task.eta)
  return (
    <div className="space-y-1.5">
      <ProgressBar
        value={task.progress}
        indeterminate={processing}
        label={`${task.request.title} progress`}
        tone={status === 'downloading' ? 'primary' : 'muted'}
      />
      <p className="flex flex-wrap gap-x-3 text-xs text-muted tabular-nums">
        {processing ? (
          <span>{PHASE_LABEL.processing}</span>
        ) : (
          <>
            <span>{formatPercent(task.progress)}</span>
            <span>{size}</span>
            {status === 'downloading' && task.speed != null && <span>{formatSpeed(task.speed)}</span>}
            {status === 'downloading' && eta && <span>{eta}</span>}
            {status === 'downloading' && task.phase && task.request.kind === 'video' && <span>{PHASE_LABEL[task.phase]}</span>}
          </>
        )}
      </p>
    </div>
  )
}

export const DownloadRow = memo(function DownloadRow({ task, drag }: { task: DownloadTask; drag?: DragHandlers }) {
  return (
    <li
      draggable={drag?.draggable}
      onDragStart={drag?.onDragStart}
      onDragOver={drag?.onDragOver}
      onDrop={drag?.onDrop}
      onDragEnd={drag?.onDragEnd}
      className={cn('flex items-center gap-3 px-4 py-3', drag?.isDragging && 'opacity-40')}
    >
      {drag?.draggable && (
        <button
          type="button"
          className="-ml-1 cursor-grab text-muted hover:text-heading"
          aria-label={`Reorder ${task.request.title}. Use arrow up and down keys to move.`}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault()
              drag.onMove(e.key === 'ArrowUp' ? -1 : 1)
            }
          }}
        >
          <GripVertical className="size-4" aria-hidden />
        </button>
      )}
      <Thumbnail src={task.request.thumbnail} kind={task.request.kind} className="h-12 w-20" />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex min-w-0 items-center gap-2">
          <p className="truncate font-medium text-heading" title={task.request.title}>
            {task.request.title}
          </p>
          <StatusBadge status={task.status} />
        </div>
        <p className="text-xs text-muted">
          {requestSummary(task.request)} · {task.request.sourceName}
        </p>
        <ProgressLine task={task} />
      </div>
      <DownloadActions task={task} />
    </li>
  )
})
