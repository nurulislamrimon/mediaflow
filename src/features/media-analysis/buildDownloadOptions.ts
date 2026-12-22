import type {
  AudioDownloadOption,
  AudioQuality,
  DownloadOption,
  MediaInfo,
  SourceFormat,
  VideoContainer,
  VideoDownloadOption,
  VideoQuality,
} from '@/types/media'

export const VIDEO_TIERS: ReadonlyArray<{ quality: Exclude<VideoQuality, 'best'>; p: number }> = [
  { quality: '1080p', p: 1080 },
  { quality: '720p', p: 720 },
  { quality: '480p', p: 480 },
  { quality: '360p', p: 360 },
]

export const AUDIO_TIERS: ReadonlyArray<{ quality: Exclude<AudioQuality, 'best'>; kbps: number }> = [
  { quality: '320k', kbps: 320 },
  { quality: '192k', kbps: 192 },
  { quality: '128k', kbps: 128 },
]

/** "1080p" means the short side, so vertical 1080×1920 video counts as 1080p. */
function shortSide(f: SourceFormat): number | null {
  if (f.width && f.height) return Math.min(f.width, f.height)
  return f.height
}

/** A tier matches formats within ±10% of its line count (e.g. 1072p still counts as 1080p). */
function inTier(f: SourceFormat, p: number): boolean {
  const s = shortSide(f)
  return s != null && s >= p * 0.9 && s <= p * 1.1
}

const byQuality = (a: SourceFormat, b: SourceFormat) =>
  (shortSide(b) ?? 0) - (shortSide(a) ?? 0) || (b.tbr ?? b.abr ?? 0) - (a.tbr ?? a.abr ?? 0)

const best = (formats: SourceFormat[]) => [...formats].sort(byQuality)[0]

function sumSizes(parts: SourceFormat[]): { bytes: number | null; approx: boolean } {
  if (parts.some((p) => p.filesize == null)) return { bytes: null, approx: false }
  return { bytes: parts.reduce((n, p) => n + (p.filesize ?? 0), 0), approx: parts.some((p) => p.filesizeApprox) }
}

function videoOption(
  quality: VideoQuality,
  container: VideoContainer,
  delivery: VideoDownloadOption['delivery'],
  video: SourceFormat,
  audio: SourceFormat | undefined,
): VideoDownloadOption {
  // Progressive formats already carry audio; adding another stream would be wasted bandwidth.
  const parts = video.acodec || !audio ? [video] : [video, audio]
  const size = sumSizes(parts)
  return {
    kind: 'video',
    key: `video:${quality}:${container}`,
    quality,
    container,
    resolution: shortSide(video),
    formatSelector: parts.map((p) => p.id).join('+'),
    delivery,
    requiresMerge: parts.length > 1,
    estimatedBytes: size.bytes,
    estimateIsApprox: size.approx,
  }
}

function buildVideoOptions(formats: SourceFormat[]): VideoDownloadOption[] {
  // Direct file links may not report dimensions; they still count for "Best available".
  const videos = formats.filter((f) => f.vcodec)
  if (videos.length === 0) return []
  const audioOnly = formats.filter((f) => f.acodec && !f.vcodec)
  const bestAudio = best(audioOnly)
  const bestAudioIn = (ext: string) => best(audioOnly.filter((a) => a.ext === ext))

  const tiers: Array<{ quality: VideoQuality; pool: SourceFormat[] }> = [
    { quality: 'best', pool: videos },
    ...VIDEO_TIERS.map((t) => ({ quality: t.quality, pool: videos.filter((f) => inTier(f, t.p)) })),
  ]

  const options: VideoDownloadOption[] = []
  for (const { quality, pool } of tiers) {
    const top = best(pool)
    if (!top) continue

    const mp4 = best(pool.filter((f) => f.ext === 'mp4'))
    const mp4Audio = bestAudioIn('m4a')
    if (mp4 && (mp4.acodec || mp4Audio || !bestAudio)) {
      options.push(videoOption(quality, 'mp4', 'native', mp4, mp4Audio))
    } else {
      options.push(videoOption(quality, 'mp4', 'remux', top, bestAudio))
    }

    const webm = best(pool.filter((f) => f.ext === 'webm'))
    const webmAudio = bestAudioIn('webm')
    if (webm && (webm.acodec || webmAudio || !bestAudio)) {
      options.push(videoOption(quality, 'webm', 'native', webm, webmAudio))
    }

    options.push(videoOption(quality, 'mkv', 'remux', top, bestAudio))
  }
  return options
}

function buildAudioOptions(formats: SourceFormat[], duration: number | null): AudioDownloadOption[] {
  const audioOnly = formats.filter((f) => f.acodec && !f.vcodec)
  const source = best(audioOnly) ?? best(formats.filter((f) => f.acodec))
  if (!source) return []
  const m4a = best(audioOnly.filter((f) => f.ext === 'm4a'))

  const base = { kind: 'audio' as const, requiresMerge: false }
  const options: AudioDownloadOption[] = []

  options.push(
    m4a
      ? { ...base, key: 'audio:best:m4a', quality: 'best', container: 'm4a', audioBitrate: null, formatSelector: m4a.id, delivery: 'native', estimatedBytes: m4a.filesize, estimateIsApprox: m4a.filesizeApprox }
      : { ...base, key: 'audio:best:m4a', quality: 'best', container: 'm4a', audioBitrate: null, formatSelector: source.id, delivery: 'convert', estimatedBytes: null, estimateIsApprox: true },
  )

  // Variable-bitrate "best" MP3 has no predictable size.
  options.push({ ...base, key: 'audio:best:mp3', quality: 'best', container: 'mp3', audioBitrate: null, formatSelector: source.id, delivery: 'convert', estimatedBytes: null, estimateIsApprox: true })
  // Only offer fixed bitrates the source can actually fill; upsampling 128k to 320k invents quality.
  const sourceKbps = source.abr ?? (source.vcodec ? null : source.tbr)
  if (sourceKbps != null) {
    for (const tier of AUDIO_TIERS) {
      if (sourceKbps < tier.kbps * 0.9) continue
      options.push({
        ...base,
        key: `audio:${tier.quality}:mp3`,
        quality: tier.quality,
        container: 'mp3',
        audioBitrate: tier.kbps,
        formatSelector: source.id,
        delivery: 'convert',
        estimatedBytes: duration ? Math.round((duration * tier.kbps * 1000) / 8) : null,
        estimateIsApprox: true,
      })
    }
  }

  options.push({ ...base, key: 'audio:best:wav', quality: 'best', container: 'wav', audioBitrate: null, formatSelector: source.id, delivery: 'convert', estimatedBytes: null, estimateIsApprox: true })
  return options
}

/** Every option here is backed by real formats from analysis; nothing is offered that can't be produced. */
export function buildDownloadOptions(media: Pick<MediaInfo, 'formats' | 'duration'>): DownloadOption[] {
  return [...buildVideoOptions(media.formats), ...buildAudioOptions(media.formats, media.duration)]
}
