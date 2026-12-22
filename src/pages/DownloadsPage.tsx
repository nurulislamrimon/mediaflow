import { CirclePause, CirclePlay, Inbox, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Button } from '@/components/common/Button'
import { Card } from '@/components/common/Card'
import { EmptyState } from '@/components/common/EmptyState'
import { Tabs } from '@/components/common/Tabs'
import { DownloadRow, type DragHandlers } from '@/components/download/DownloadRow'
import { PageHeader } from '@/components/layout/PageHeader'
import { moveItem } from '@/features/download-queue/moveItem'
import { useDownloadActions } from '@/features/download-queue/useDownloadActions'
import { useDownloadStore, useTaskCounts, useTaskList } from '@/stores/download.store'
import { useUiStore } from '@/stores/ui.store'
import type { DownloadTask } from '@/types/download'

type Tab = 'all' | 'active' | 'queued' | 'completed' | 'failed'
const TABS: readonly Tab[] = ['all', 'active', 'queued', 'completed', 'failed']

const MATCH: Record<Tab, (t: DownloadTask) => boolean> = {
  all: () => true,
  active: (t) => t.status === 'downloading',
  queued: (t) => t.status === 'queued' || t.status === 'paused',
  completed: (t) => t.status === 'completed',
  failed: (t) => t.status === 'failed' || t.status === 'cancelled',
}

const EMPTY: Record<Tab, { title: string; description: string }> = {
  all: { title: 'No downloads yet', description: 'Add a link to start your first download.' },
  active: { title: 'Nothing downloading', description: 'Queued downloads start automatically when a slot is free.' },
  queued: { title: 'The queue is empty', description: 'Use “Add to queue” on the format screen to line up downloads.' },
  completed: { title: 'No completed downloads', description: 'Finished downloads will appear here.' },
  failed: { title: 'No failed downloads', description: 'Downloads that fail or are cancelled show up here so you can retry them.' },
}

export function DownloadsPage() {
  const [params, setParams] = useSearchParams()
  const tabParam = params.get('tab') as Tab | null
  const tab: Tab = tabParam && TABS.includes(tabParam) ? tabParam : 'all'
  const list = useTaskList()
  const counts = useTaskCounts()
  const { pauseAll, resumeAll } = useDownloadActions()
  const openAdd = useUiStore((s) => s.setAddDialogOpen)
  const reorder = useDownloadStore((s) => s.reorder)
  const [dragId, setDragId] = useState<string | null>(null)

  const rows = useMemo(() => list.filter(MATCH[tab]), [list, tab])
  const queueIds = useMemo(() => list.filter(MATCH.queued).map((t) => t.id), [list])
  const canPauseAll = list.some((t) => t.status === 'downloading' || t.status === 'queued')
  const canResumeAll = list.some((t) => t.status === 'paused')

  const dragFor = (task: DownloadTask): DragHandlers | undefined => {
    if (tab !== 'queued' || rows.length < 2) return undefined
    const move = (toIndex: number) => void reorder(moveItem(queueIds, task.id, toIndex))
    return {
      draggable: true,
      isDragging: dragId === task.id,
      onDragStart: (e) => {
        e.dataTransfer.effectAllowed = 'move'
        setDragId(task.id)
      },
      onDragOver: (e) => e.preventDefault(),
      onDrop: (e) => {
        e.preventDefault()
        if (dragId && dragId !== task.id) void reorder(moveItem(queueIds, dragId, queueIds.indexOf(task.id)))
        setDragId(null)
      },
      onDragEnd: () => setDragId(null),
      onMove: (delta) => move(queueIds.indexOf(task.id) + delta),
    }
  }

  return (
    <>
      <PageHeader
        title="Downloads"
        description="Active, queued and finished downloads."
        actions={
          <>
            <Button onClick={pauseAll} disabled={!canPauseAll}>
              <CirclePause aria-hidden />
              Pause all
            </Button>
            <Button onClick={resumeAll} disabled={!canResumeAll}>
              <CirclePlay aria-hidden />
              Resume all
            </Button>
            <Button variant="primary" onClick={() => openAdd(true)}>
              <Plus aria-hidden />
              Add download
            </Button>
          </>
        }
      />

      <Tabs
        label="Filter downloads"
        value={tab}
        onChange={(t) => setParams(t === 'all' ? {} : { tab: t }, { replace: true })}
        items={[
          { value: 'all', label: 'All', count: counts.all },
          { value: 'active', label: 'Active', count: counts.active },
          { value: 'queued', label: 'Queued', count: counts.queued },
          { value: 'completed', label: 'Completed', count: counts.completed },
          { value: 'failed', label: 'Failed', count: counts.failed },
        ]}
      />

      <div role="tabpanel" aria-label={`${tab} downloads`} className="mt-4">
        {rows.length === 0 ? (
          <EmptyState
            icon={Inbox}
            {...EMPTY[tab]}
            action={
              tab === 'all' && (
                <Button variant="primary" onClick={() => openAdd(true)}>
                  <Plus aria-hidden />
                  Add download
                </Button>
              )
            }
          />
        ) : (
          <>
            {tab === 'queued' && rows.length > 1 && <p className="mb-2 text-xs text-muted">Drag to reorder, or focus the handle and use the arrow keys. Downloads start from the top.</p>}
            <Card>
              {/* shortcut: not virtualized; fine for hundreds of rows, virtualize if lists grow to thousands. */}
              <ul className="divide-y divide-border">
                {rows.map((t) => (
                  <DownloadRow key={t.id} task={t} drag={dragFor(t)} />
                ))}
              </ul>
            </Card>
          </>
        )}
      </div>
    </>
  )
}
