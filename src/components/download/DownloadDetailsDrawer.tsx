import type { ReactNode } from 'react'
import { Dialog } from '@/components/common/Dialog'
import { Thumbnail } from '@/components/common/Thumbnail'
import { ERROR_COPY } from '@/features/errors/errorCopy'
import { useDownloadStore } from '@/stores/download.store'
import { useUiStore } from '@/stores/ui.store'
import { formatBytes, formatDateTime, formatSpeed } from '@/utils/format'
import { DELIVERY_LABEL, containerLabel, qualityLabel } from '@/utils/labels'
import { DownloadActions } from './DownloadActions'
import { StatusBadge } from './StatusBadge'

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[8rem_1fr] gap-3 py-2 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-heading">{children}</dd>
    </div>
  )
}

export function DownloadDetailsDrawer() {
  const id = useUiStore((s) => s.detailsTaskId)
  const close = useUiStore((s) => s.showDetails)
  const task = useDownloadStore((s) => (id ? s.tasks[id] : undefined))
  const r = task?.request

  return (
    <Dialog open={!!task} onClose={() => close(null)} title="Download details" variant="drawer">
      {task && r && (
        <div className="space-y-5">
          <Thumbnail src={r.thumbnail} kind={r.kind} className="aspect-video w-full" />
          <div>
            <h3 className="font-semibold text-heading">{r.title}</h3>
            <div className="mt-2 flex items-center justify-between gap-2">
              <StatusBadge status={task.status} />
              <DownloadActions task={task} />
            </div>
          </div>

          {task.error && (
            <div role="alert" className="rounded-lg border border-danger/30 bg-danger-soft p-3 text-sm">
              <p className="font-medium text-danger">{ERROR_COPY[task.error.code].title}</p>
              <p className="mt-1 text-heading">{task.error.message}</p>
              <p className="mt-1 text-muted">{ERROR_COPY[task.error.code].hint}</p>
              {task.error.detail && (
                <details className="mt-2">
                  <summary className="cursor-pointer text-xs text-muted">Technical details</summary>
                  <pre className="mt-1 max-h-40 overflow-auto rounded bg-surface p-2 text-xs whitespace-pre-wrap">{task.error.detail}</pre>
                </details>
              )}
            </div>
          )}

          <dl className="divide-y divide-border">
            <Row label="Source">
              <span className="select-text">{r.url}</span>
            </Row>
            <Row label="Site">{r.sourceName}</Row>
            {r.creator && <Row label="Creator">{r.creator}</Row>}
            <Row label="Format">
              {containerLabel(r.container)} · {DELIVERY_LABEL[r.delivery]}
            </Row>
            <Row label="Quality">{qualityLabel(r.quality)}</Row>
            <Row label="File size">{formatBytes(task.fileSize ?? task.totalBytes)}</Row>
            <Row label="Save location">
              <span className="select-text">{task.filePath ?? r.outputDir}</span>
              {task.status === 'completed' && !task.fileExists && <span className="mt-1 block text-xs text-danger">{ERROR_COPY.file_missing.title}</span>}
            </Row>
            <Row label="Added">{formatDateTime(task.createdAt)}</Row>
            <Row label="Started">{formatDateTime(task.startedAt)}</Row>
            <Row label="Completed">{formatDateTime(task.completedAt)}</Row>
            <Row label="Average speed">{formatSpeed(task.averageSpeed)}</Row>
            <Row label="Peak speed">{formatSpeed(task.peakSpeed)}</Row>
          </dl>
        </div>
      )}
    </Dialog>
  )
}
