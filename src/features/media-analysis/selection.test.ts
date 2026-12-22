import { describe, expect, it } from 'vitest'
import type { DownloadOption } from '@/types/media'
import { buildRequest, resolveSelection, sanitizeFilename } from './selection'

const opt = (key: string, extra: Partial<DownloadOption> = {}): DownloadOption => {
  const [kind, quality, container] = key.split(':') as [string, string, string]
  return {
    key, kind, quality, container, formatSelector: 'x', delivery: 'native', requiresMerge: false,
    estimatedBytes: null, estimateIsApprox: false, resolution: null, audioBitrate: null, ...extra,
  } as DownloadOption
}

const options = [opt('video:best:mp4'), opt('video:best:mkv'), opt('video:720p:mp4'), opt('audio:best:mp3'), opt('audio:128k:mp3')]

describe('resolveSelection', () => {
  it('honours an available wish exactly', () => {
    expect(resolveSelection(options, { kind: 'video', quality: '720p', container: 'mp4' })?.key).toBe('video:720p:mp4')
  })

  it('falls back container-first, then quality, then kind', () => {
    expect(resolveSelection(options, { kind: 'video', quality: '720p', container: 'mkv' })?.key).toBe('video:720p:mp4')
    expect(resolveSelection(options, { kind: 'video', quality: '1080p', container: 'mkv' })?.key).toBe('video:best:mkv')
    expect(resolveSelection(options.filter((o) => o.kind === 'audio'), { kind: 'video' })?.key).toBe('audio:best:mp3')
  })

  it('returns null with no options', () => {
    expect(resolveSelection([], {})).toBeNull()
  })
})

describe('buildRequest', () => {
  const media = { id: 'm', title: 'T', thumbnail: null, sourceUrl: 'https://x.com/v', sourceName: 'X', duration: 10, creator: null, formats: [] }
  const adv = { outputDir: '/d', filename: '  my: file?  ', subtitles: true, subtitleLanguages: 'en, de', embedSubtitles: true, embedMetadata: true, embedThumbnail: true }

  it('sanitises the filename and parses subtitle languages', () => {
    const r = buildRequest(media, opt('video:best:mp4'), adv)
    expect(r.filename).toBe('my file')
    expect(r.subtitles).toEqual({ enabled: true, languages: ['en', 'de'], embed: true })
  })

  it('drops options the container cannot carry', () => {
    const r = buildRequest(media, opt('video:best:webm'), adv)
    expect(r.embedThumbnail).toBe(false)
    const a = buildRequest(media, opt('audio:best:mp3'), adv)
    expect(a.subtitles.enabled).toBe(false)
  })

  it('uses null filename when empty after sanitising', () => {
    expect(buildRequest(media, opt('video:best:mp4'), { ...adv, filename: '???' }).filename).toBeNull()
  })
})

it('sanitizeFilename strips reserved characters', () => {
  expect(sanitizeFilename('a<b>c:"d"/e\\f|g?h*')).toBe('abcdefgh')
})
