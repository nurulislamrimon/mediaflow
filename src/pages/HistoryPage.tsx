import { CircleAlert, History, Search, SearchX } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Card } from '@/components/common/Card'
import { EmptyState } from '@/components/common/EmptyState'
import { Select, TextInput } from '@/components/common/Field'
import { Thumbnail } from '@/components/common/Thumbnail'
import { DownloadActions } from '@/components/download/DownloadActions'
import { StatusBadge } from '@/components/download/StatusBadge'
import { PageHeader } from '@/components/layout/PageHeader'
import {
  DEFAULT_HISTORY_FILTERS,
  fileNameOf,
  filterHistory,
  historyDate,
  historySources,
  type HistoryFilters,
} from '@/features/download-history/filterHistory'
import { useTaskList } from '@/stores/download.store'
import type { DownloadTask } from '@/types/download'
import { formatBytes, formatDateTime } from '@/utils/format'
import { requestSummary } from '@/utils/labels'

function HistoryRow({ task }: { task: DownloadTask }) {
  const missing = task.status === 'completed' && !task.fileExists
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <Thumbnail src={task.request.thumbnail} kind={task.request.kind} className="h-12 w-20" />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <p className="truncate font-medium text-heading" title={task.request.title}>
            {task.request.title}
          </p>
          {task.status !== 'completed' && <StatusBadge status={task.status} />}
        </div>
        <p className="mt-0.5 truncate text-xs text-muted" title={task.filePath ?? undefined}>
          {fileNameOf(task) || task.request.sourceName}
        </p>
        <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted">
          <span>{requestSummary(task.request)}</span>
          <span>{formatBytes(task.fileSize ?? task.totalBytes)}</span>
          <span>{formatDateTime(historyDate(task))}</span>
          {missing && (
            <span className="flex items-center gap-1 text-danger">
              <CircleAlert className="size-3" aria-hidden /> File moved or deleted
            </span>
          )}
        </p>
      </div>
      <DownloadActions task={task} />
    </li>
  )
}

export function HistoryPage() {
  const list = useTaskList()
  const [filters, setFilters] = useState<HistoryFilters>(DEFAULT_HISTORY_FILTERS)
  const set = (patch: Partial<HistoryFilters>) => setFilters((f) => ({ ...f, ...patch }))
  const rows = useMemo(() => filterHistory(list, filters), [list, filters])
  const sources = useMemo(() => historySources(list), [list])
  const hasHistory = useMemo(() => filterHistory(list, DEFAULT_HISTORY_FILTERS).length > 0, [list])

  return (
    <>
      <PageHeader title="History" description="Everything you’ve downloaded, newest first." />

      {!hasHistory ? (
        <EmptyState icon={History} title="No history yet" description="Completed, failed and cancelled downloads are kept here." />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            <div className="relative min-w-56 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <TextInput
                data-page-search
                type="search"
                value={filters.query}
                onChange={(e) => set({ query: e.target.value })}
                placeholder="Search by title or file name"
                aria-label="Search history"
                className="pl-9"
              />
            </div>
            <Select aria-label="Date" value={filters.dateRange} onChange={(e) => set({ dateRange: e.target.value as HistoryFilters['dateRange'] })} className="w-auto">
              <option value="all">Any date</option>
              <option value="today">Today</option>
              <option value="week">Last 7 days</option>
              <option value="month">Last 30 days</option>
            </Select>
            <Select aria-label="Source" value={filters.source} onChange={(e) => set({ source: e.target.value })} className="w-auto">
              <option value="all">All sources</option>
              {sources.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
            <Select aria-label="Status" value={filters.status} onChange={(e) => set({ status: e.target.value as HistoryFilters['status'] })} className="w-auto">
              <option value="all">Any status</option>
              <option value="completed">Completed</option>
              <option value="failed">Failed</option>
              <option value="cancelled">Cancelled</option>
            </Select>
            <Select aria-label="Sort by" value={filters.sort} onChange={(e) => set({ sort: e.target.value as HistoryFilters['sort'] })} className="w-auto">
              <option value="date-desc">Newest first</option>
              <option value="date-asc">Oldest first</option>
              <option value="name-asc">Name A–Z</option>
              <option value="name-desc">Name Z–A</option>
              <option value="size-desc">Largest first</option>
              <option value="size-asc">Smallest first</option>
            </Select>
          </div>

          {rows.length === 0 ? (
            <EmptyState icon={SearchX} title="No matches" description="Try a different search or clear the filters." />
          ) : (
            <Card>
              <ul className="divide-y divide-border">
                {rows.map((t) => (
                  <HistoryRow key={t.id} task={t} />
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </>
  )
}
