import type { DownloadRequest, DownloadTask } from '@/types/download'

export function makeRequest(over: Partial<DownloadRequest> = {}): DownloadRequest {
  return {
    url: 'https://example.com/watch/1',
    title: 'Sample video',
    thumbnail: null,
    sourceName: 'Example',
    creator: null,
    duration: 120,
    kind: 'video',
    quality: '1080p',
    container: 'mp4',
    delivery: 'native',
    formatSelector: '137+140',
    audioBitrate: null,
    expectedBytes: 10_000_000,
    outputDir: '/downloads',
    filename: null,
    subtitles: { enabled: false, languages: ['en'], embed: true },
    embedMetadata: true,
    embedThumbnail: false,
    ...over,
  }
}

let seq = 0
export function makeTask(over: Omit<Partial<DownloadTask>, 'request'> & { request?: Partial<DownloadRequest> } = {}): DownloadTask {
  const { request, ...rest } = over
  seq++
  return {
    id: `task-${seq}`,
    request: makeRequest(request),
    status: 'queued',
    phase: null,
    progress: 0,
    downloadedBytes: 0,
    totalBytes: null,
    speed: null,
    eta: null,
    position: seq,
    createdAt: 1_700_000_000_000 + seq,
    startedAt: null,
    completedAt: null,
    filePath: null,
    fileSize: null,
    fileExists: false,
    error: null,
    averageSpeed: null,
    peakSpeed: null,
    ...rest,
  }
}
