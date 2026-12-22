import type { DownloadStatus, DownloadTask } from '@/types/download'

export type HistoryDateRange = 'all' | 'today' | 'week' | 'month'
export type HistorySort = 'date-desc' | 'date-asc' | 'name-asc' | 'name-desc' | 'size-desc' | 'size-asc'
export type HistoryStatusFilter = 'all' | Extract<DownloadStatus, 'completed' | 'failed' | 'cancelled'>

export interface HistoryFilters {
  query: string
  dateRange: HistoryDateRange
  source: string // 'all' or a sourceName
  status: HistoryStatusFilter
  sort: HistorySort
}

export const DEFAULT_HISTORY_FILTERS: HistoryFilters = { query: '', dateRange: 'all', source: 'all', status: 'all', sort: 'date-desc' }

const DAY = 86_400_000

export const historyDate = (t: DownloadTask) => t.completedAt ?? t.createdAt

export function fileNameOf(t: DownloadTask): string {
  return t.filePath?.split(/[\\/]/).pop() ?? ''
}

function startOf(range: HistoryDateRange, now: number): number {
  if (range === 'all') return 0
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  return today.getTime() - { today: 0, week: 6, month: 29 }[range] * DAY
}

export function filterHistory(tasks: DownloadTask[], filters: HistoryFilters, now = Date.now()): DownloadTask[] {
  const q = filters.query.trim().toLowerCase()
  const from = startOf(filters.dateRange, now)
  const rows = tasks.filter(
    (t) =>
      (t.status === 'completed' || t.status === 'failed' || t.status === 'cancelled') &&
      (filters.status === 'all' || t.status === filters.status) &&
      (filters.source === 'all' || t.request.sourceName === filters.source) &&
      historyDate(t) >= from &&
      (!q || t.request.title.toLowerCase().includes(q) || fileNameOf(t).toLowerCase().includes(q)),
  )

  const name = (t: DownloadTask) => (fileNameOf(t) || t.request.title).toLowerCase()
  const size = (t: DownloadTask) => t.fileSize ?? t.totalBytes ?? -1
  const compare: Record<HistorySort, (a: DownloadTask, b: DownloadTask) => number> = {
    'date-desc': (a, b) => historyDate(b) - historyDate(a),
    'date-asc': (a, b) => historyDate(a) - historyDate(b),
    'name-asc': (a, b) => name(a).localeCompare(name(b)),
    'name-desc': (a, b) => name(b).localeCompare(name(a)),
    'size-desc': (a, b) => size(b) - size(a),
    'size-asc': (a, b) => size(a) - size(b),
  }
  return rows.sort(compare[filters.sort])
}

export function historySources(tasks: DownloadTask[]): string[] {
  return [...new Set(tasks.map((t) => t.request.sourceName))].sort()
}
