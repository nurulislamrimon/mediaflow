import type { DownloadRequest, DownloadTask } from '@/types/download'
import type { AppError } from '@/types/errors'
import { DEFAULT_SETTINGS } from '@/features/preferences/settings'
import { nextStatus } from '@/features/download-queue/transitions'
import type { Settings } from '@/types/settings'
import type { DownloadEvent, Services } from '../types'
import { AUDIO_FIXTURE, VIDEO_FIXTURE } from './fixtures'

export interface MockOptions {
  /** Simulated analysis latency. */
  latencyMs?: number
  /** Progress tick interval. */
  tickMs?: number
  /** Simulated bytes per second per download. */
  bytesPerSecond?: number
}

const fail = (code: AppError['code'], message: string): never => {
  throw { code, message } satisfies AppError
}

/**
 * In-memory stand-in for the Rust backend. Prototype/test only: it simulates analysis and
 * download progress with timers, honouring the same status rules and concurrency limit.
 */
export function createMockServices({ latencyMs = 700, tickMs = 250, bytesPerSecond = 12_000_000 }: MockOptions = {}): Services {
  let settings: Settings = { ...DEFAULT_SETTINGS, downloadDir: '~/Downloads' }
  const tasks = new Map<string, DownloadTask>()
  const listeners = new Set<(e: DownloadEvent) => void>()
  let timer: ReturnType<typeof setInterval> | null = null
  let seq = 0

  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
  const emit = (e: DownloadEvent) => listeners.forEach((l) => l(e))
  const get = (id: string) => tasks.get(id) ?? fail('unknown', 'Download not found.')
  const put = (task: DownloadTask) => {
    tasks.set(task.id, task)
    emit({ type: 'updated', task: { ...task } })
  }

  function schedule() {
    const running = [...tasks.values()].filter((t) => t.status === 'downloading').length
    const queued = [...tasks.values()].filter((t) => t.status === 'queued').sort((a, b) => a.position - b.position)
    for (const t of queued.slice(0, Math.max(0, settings.maxConcurrentDownloads - running))) {
      put({ ...t, status: 'downloading', phase: t.request.kind === 'video' ? 'video' : 'audio', startedAt: t.startedAt ?? Date.now(), error: null })
    }
    const anyRunning = [...tasks.values()].some((t) => t.status === 'downloading')
    if (anyRunning && !timer) timer = setInterval(tick, tickMs)
    if (!anyRunning && timer) {
      clearInterval(timer)
      timer = null
    }
  }

  function tick() {
    for (const t of tasks.values()) {
      if (t.status !== 'downloading') continue
      const total = t.totalBytes ?? t.request.expectedBytes ?? 80_000_000
      const speed = bytesPerSecond * (0.85 + Math.random() * 0.3)
      const downloadedBytes = Math.min(total, t.downloadedBytes + (speed * tickMs) / 1000)
      const progress = downloadedBytes / total
      if (t.request.url.includes('fail') && progress > 0.4) {
        put({ ...t, status: 'failed', speed: null, eta: null, phase: null, error: { code: 'network', message: 'The connection was lost while downloading.', detail: 'ERROR: [mock] Connection reset by peer' } })
        continue
      }
      if (progress >= 1) {
        const ext = t.request.container
        const name = `${t.request.filename ?? t.request.title}.${ext}`
        put({ ...t, status: 'completed', progress: 1, downloadedBytes: total, totalBytes: total, speed: null, eta: null, phase: null, completedAt: Date.now(), filePath: `${t.request.outputDir}/${name}`, fileSize: total, fileExists: true, averageSpeed: bytesPerSecond, peakSpeed: Math.round(bytesPerSecond * 1.15) })
        continue
      }
      put({ ...t, progress, downloadedBytes, totalBytes: total, speed, eta: (total - downloadedBytes) / speed, peakSpeed: Math.max(t.peakSpeed ?? 0, speed), phase: progress > 0.97 && t.request.delivery !== 'native' ? 'processing' : t.phase })
    }
    schedule()
  }

  function transition(id: string, action: 'pause' | 'resume' | 'cancel' | 'retry') {
    const t = get(id)
    const status = nextStatus(t.status, action) ?? fail('unknown', `Can’t ${action} a ${t.status} download.`)
    const reset = action === 'retry' ? { progress: 0, downloadedBytes: 0, error: null } : {}
    put({ ...t, ...reset, status, speed: null, eta: null, phase: null })
    schedule()
  }

  return {
    analysis: {
      async analyzeUrl(url) {
        await wait(latencyMs)
        if (url.includes('unsupported')) fail('unsupported_source', 'This website isn’t supported.')
        if (url.includes('unavailable')) fail('unavailable', 'This media is private, removed or unavailable in your region.')
        if (url.includes('offline')) fail('network', 'Couldn’t reach the website. Check your internet connection.')
        const fixture = url.includes('soundcloud') ? AUDIO_FIXTURE : VIDEO_FIXTURE
        return { ...fixture, id: `mock-${++seq}`, sourceUrl: url }
      },
    },
    downloads: {
      list: async () => [...tasks.values()].map((t) => ({ ...t })),
      async create(request: DownloadRequest, priority: boolean) {
        const positions = [...tasks.values()].map((t) => t.position)
        const task: DownloadTask = {
          id: `mock-dl-${++seq}`, request, status: 'queued', phase: null, progress: 0, downloadedBytes: 0,
          totalBytes: request.expectedBytes, speed: null, eta: null,
          position: priority ? Math.min(0, ...positions) - 1 : Math.max(0, ...positions) + 1,
          createdAt: Date.now(), startedAt: null, completedAt: null, filePath: null, fileSize: null, fileExists: false,
          error: null, averageSpeed: null, peakSpeed: null,
        }
        put(task)
        schedule()
        return { ...get(task.id) }
      },
      pause: async (id) => transition(id, 'pause'),
      resume: async (id) => transition(id, 'resume'),
      cancel: async (id) => transition(id, 'cancel'),
      retry: async (id) => transition(id, 'retry'),
      async remove(id) {
        const t = get(id)
        if (t.status === 'downloading') fail('unknown', 'Pause or cancel the download before removing it.')
        tasks.delete(id)
        emit({ type: 'removed', id })
      },
      async pauseAll() {
        for (const t of tasks.values()) if (t.status === 'downloading' || t.status === 'queued') put({ ...t, status: 'paused', speed: null, eta: null })
        schedule()
      },
      async resumeAll() {
        for (const t of tasks.values()) if (t.status === 'paused') put({ ...t, status: 'queued' })
        schedule()
      },
      async reorder(ids) {
        ids.forEach((id, i) => {
          const t = tasks.get(id)
          if (t) put({ ...t, position: i })
        })
        schedule()
      },
      subscribe(listener) {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
    },
    settings: {
      get: async () => ({ ...settings }),
      async update(patch) {
        settings = { ...settings, ...patch }
        schedule()
        return { ...settings }
      },
      async reset() {
        settings = { ...DEFAULT_SETTINGS, downloadDir: '~/Downloads' }
        return { ...settings }
      },
    },
    system: {
      openFile: async () => undefined,
      revealFile: async () => undefined,
      openDirectory: async () => undefined,
      pickDirectory: async (current) => current,
      readClipboardText: async () => navigator.clipboard?.readText?.().catch(() => null) ?? null,
      notify: async () => undefined,
      setLaunchOnStartup: async () => undefined,
      openReleasesPage: async () => undefined,
      clearCache: async () => 0,
      quit: async () => undefined,
    },
    engine: {
      getStatus: async () => ({ state: 'ready', label: 'Prototype engine', mode: 'mock', ytDlpVersion: null, ffmpegVersion: null, binDir: null, tempDir: null, logsDir: null, error: null }),
      update: async () => fail('unknown', 'Updating isn’t available in the browser prototype.'),
    },
  }
}
