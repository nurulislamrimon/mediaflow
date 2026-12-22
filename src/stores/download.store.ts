import { useMemo } from 'react'
import { create } from 'zustand'
import { services } from '@/services'
import { notifyStatusChange } from '@/features/download-queue/notifications'
import type { DownloadRequest, DownloadTask } from '@/types/download'
import { toAppError, type AppError } from '@/types/errors'

interface DownloadState {
  tasks: Record<string, DownloadTask>
  loaded: boolean
  error: AppError | null
  /** Loads tasks and subscribes to backend events. Returns the unsubscribe function. */
  init: () => () => void
  create: (request: DownloadRequest, priority: boolean) => Promise<DownloadTask>
  pause: (id: string) => Promise<void>
  resume: (id: string) => Promise<void>
  cancel: (id: string) => Promise<void>
  retry: (id: string) => Promise<void>
  remove: (id: string, deleteFile: boolean) => Promise<void>
  pauseAll: () => Promise<void>
  resumeAll: () => Promise<void>
  reorder: (ids: string[]) => Promise<void>
}

const upsert = (tasks: Record<string, DownloadTask>, task: DownloadTask) => ({ ...tasks, [task.id]: task })

export const useDownloadStore = create<DownloadState>()((set, get) => ({
  tasks: {},
  loaded: false,
  error: null,

  init() {
    const unsubscribe = services.downloads.subscribe((event) => {
      if (event.type === 'removed') {
        const { [event.id]: _removed, ...rest } = get().tasks
        set({ tasks: rest })
        return
      }
      const previous = get().tasks[event.task.id]
      set({ tasks: upsert(get().tasks, event.task) })
      notifyStatusChange(previous, event.task)
    })
    services.downloads
      .list()
      .then((list) => set({ tasks: Object.fromEntries(list.map((t) => [t.id, t])), loaded: true, error: null }))
      .catch((e) => set({ loaded: true, error: toAppError(e) }))
    return unsubscribe
  },

  async create(request, priority) {
    const task = await services.downloads.create(request, priority)
    set({ tasks: upsert(get().tasks, task) })
    return task
  },
  pause: (id) => services.downloads.pause(id),
  resume: (id) => services.downloads.resume(id),
  cancel: (id) => services.downloads.cancel(id),
  retry: (id) => services.downloads.retry(id),
  remove: (id, deleteFile) => services.downloads.remove(id, deleteFile),
  pauseAll: () => services.downloads.pauseAll(),
  resumeAll: () => services.downloads.resumeAll(),
  async reorder(ids) {
    // Optimistic so drag-and-drop feels instant; the backend echoes the same positions.
    const tasks = { ...get().tasks }
    ids.forEach((id, position) => {
      const t = tasks[id]
      if (t) tasks[id] = { ...t, position }
    })
    set({ tasks })
    await services.downloads.reorder(ids)
  },
}))

const STATUS_ORDER = { downloading: 0, queued: 1, paused: 2, failed: 3, cancelled: 4, completed: 5 } as const

/** Running first, then the queue in order, then finished work newest first. */
export function sortTasks(a: DownloadTask, b: DownloadTask): number {
  return (
    STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
    (a.status === 'queued' || a.status === 'paused' ? a.position - b.position : 0) ||
    (b.completedAt ?? b.createdAt) - (a.completedAt ?? a.createdAt)
  )
}

export function useTaskList(): DownloadTask[] {
  const tasks = useDownloadStore((s) => s.tasks)
  return useMemo(() => Object.values(tasks).sort(sortTasks), [tasks])
}

export function useTaskCounts() {
  const list = useTaskList()
  return useMemo(() => {
    const counts = { all: list.length, active: 0, queued: 0, completed: 0, failed: 0 }
    for (const t of list) {
      if (t.status === 'downloading') counts.active++
      else if (t.status === 'queued' || t.status === 'paused') counts.queued++
      else if (t.status === 'completed') counts.completed++
      else counts.failed++
    }
    return counts
  }, [list])
}
