import type { DownloadRequest, DownloadStatus } from '@/types/download'
import type { AudioQuality, Container, Delivery, VideoQuality } from '@/types/media'

export function qualityLabel(q: VideoQuality | AudioQuality): string {
  if (q === 'best') return 'Best available'
  return q.endsWith('k') ? `${q.slice(0, -1)} kbps` : q
}

export const containerLabel = (c: Container) => c.toUpperCase()

export const DELIVERY_LABEL: Record<Delivery, string> = {
  native: 'Original',
  remux: 'Remuxed',
  convert: 'Converted',
}

export const DELIVERY_HINT: Record<Delivery, string> = {
  native: 'Downloaded as-is from the source.',
  remux: 'Streams are repackaged into this container without quality loss.',
  convert: 'Audio is re-encoded with FFmpeg after downloading.',
}

export function requestSummary(r: Pick<DownloadRequest, 'container' | 'quality'>): string {
  return `${containerLabel(r.container)} · ${qualityLabel(r.quality)}`
}

export const STATUS_LABEL: Record<DownloadStatus, string> = {
  queued: 'Queued',
  downloading: 'Downloading',
  paused: 'Paused',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Cancelled',
}
