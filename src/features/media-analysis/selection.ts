import type { DownloadRequest } from '@/types/download'
import type { AudioQuality, Container, DownloadOption, MediaInfo, MediaKind, VideoQuality } from '@/types/media'

export type Quality = VideoQuality | AudioQuality

export interface Selection {
  kind: MediaKind
  quality: Quality
  container: Container
}

const unique = <T,>(xs: T[]) => [...new Set(xs)]

export function kindsOf(options: DownloadOption[]): MediaKind[] {
  return unique(options.map((o) => o.kind))
}

export function qualitiesOf(options: DownloadOption[], kind: MediaKind): Quality[] {
  return unique(options.filter((o) => o.kind === kind).map((o) => o.quality))
}

export function optionsFor(options: DownloadOption[], kind: MediaKind, quality: Quality): DownloadOption[] {
  return options.filter((o) => o.kind === kind && o.quality === quality)
}

/**
 * Snaps a wished-for selection onto what is actually available, keeping as much of the wish as
 * possible (kind, then quality, then container). Returns null when there is nothing to download.
 */
export function resolveSelection(options: DownloadOption[], wish: Partial<Selection>): DownloadOption | null {
  const kinds = kindsOf(options)
  const kind = wish.kind && kinds.includes(wish.kind) ? wish.kind : kinds[0]
  if (!kind) return null
  const qualities = qualitiesOf(options, kind)
  const quality = wish.quality && qualities.includes(wish.quality) ? wish.quality : qualities[0]
  if (!quality) return null
  const candidates = optionsFor(options, kind, quality)
  return candidates.find((o) => o.container === wish.container) ?? candidates[0] ?? null
}

export interface AdvancedOptions {
  outputDir: string
  filename: string
  subtitles: boolean
  subtitleLanguages: string
  embedSubtitles: boolean
  embedMetadata: boolean
  embedThumbnail: boolean
}

/** Containers that can hold an embedded cover image. */
export const supportsThumbnailEmbed = (c: Container) => c === 'mp4' || c === 'mkv' || c === 'm4a' || c === 'mp3'

export function sanitizeFilename(name: string): string {
  // Control characters are invalid in file names on every OS.
  // oxlint-disable-next-line no-control-regex
  return name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 200)
}

export function buildRequest(media: MediaInfo, option: DownloadOption, adv: AdvancedOptions): DownloadRequest {
  const languages = adv.subtitleLanguages.split(',').map((l) => l.trim()).filter(Boolean)
  const filename = sanitizeFilename(adv.filename)
  return {
    url: media.sourceUrl,
    title: media.title,
    thumbnail: media.thumbnail,
    sourceName: media.sourceName,
    creator: media.creator,
    duration: media.duration,
    kind: option.kind,
    quality: option.quality,
    container: option.container,
    delivery: option.delivery,
    formatSelector: option.formatSelector,
    audioBitrate: option.kind === 'audio' ? option.audioBitrate : null,
    expectedBytes: option.estimatedBytes,
    outputDir: adv.outputDir,
    filename: filename || null,
    subtitles: {
      enabled: option.kind === 'video' && adv.subtitles && languages.length > 0,
      languages,
      embed: adv.embedSubtitles,
    },
    embedMetadata: adv.embedMetadata,
    embedThumbnail: adv.embedThumbnail && supportsThumbnailEmbed(option.container),
  }
}
