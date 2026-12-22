import { describe, expect, it } from 'vitest'
import type { SourceFormat } from '@/types/media'
import { buildDownloadOptions } from './buildDownloadOptions'

const f = (p: Partial<SourceFormat> & { id: string; ext: string }): SourceFormat => ({
  vcodec: null, acodec: null, width: null, height: null, fps: null, abr: null, tbr: null, filesize: null, filesizeApprox: false, ...p,
})

// Shaped like a typical YouTube response: separate video and audio streams.
const youtubeLike: SourceFormat[] = [
  f({ id: '137', ext: 'mp4', vcodec: 'avc1', width: 1920, height: 1080, tbr: 4000, filesize: 100_000_000 }),
  f({ id: '248', ext: 'webm', vcodec: 'vp9', width: 1920, height: 1080, tbr: 3000, filesize: 80_000_000 }),
  f({ id: '136', ext: 'mp4', vcodec: 'avc1', width: 1280, height: 720, tbr: 2000, filesize: 50_000_000 }),
  f({ id: '140', ext: 'm4a', acodec: 'mp4a', abr: 129, filesize: 5_000_000 }),
  f({ id: '251', ext: 'webm', acodec: 'opus', abr: 160, filesize: 6_000_000, filesizeApprox: true }),
]

const keys = (formats: SourceFormat[], duration: number | null = 300) =>
  buildDownloadOptions({ formats, duration }).map((o) => o.key)

describe('buildDownloadOptions', () => {
  it('offers only tiers that exist in the source', () => {
    const k = keys(youtubeLike)
    expect(k).toContain('video:1080p:mp4')
    expect(k).toContain('video:720p:mp4')
    expect(k).not.toContain('video:480p:mp4')
    expect(k).not.toContain('video:360p:mp4')
  })

  it('uses native mp4 streams with m4a audio and sums exact sizes', () => {
    const opt = buildDownloadOptions({ formats: youtubeLike, duration: 300 }).find((o) => o.key === 'video:1080p:mp4')
    expect(opt).toMatchObject({ formatSelector: '137+140', delivery: 'native', requiresMerge: true, estimatedBytes: 105_000_000, estimateIsApprox: false })
  })

  it('marks sizes approximate when any part is approximate', () => {
    const opt = buildDownloadOptions({ formats: youtubeLike, duration: 300 }).find((o) => o.key === 'video:1080p:webm')
    expect(opt).toMatchObject({ formatSelector: '248+251', delivery: 'native', estimatedBytes: 86_000_000, estimateIsApprox: true })
  })

  it('does not offer webm at a tier without a webm stream, and mkv is always a remux', () => {
    const k = keys(youtubeLike)
    expect(k).not.toContain('video:720p:webm')
    const mkv = buildDownloadOptions({ formats: youtubeLike, duration: 300 }).find((o) => o.key === 'video:720p:mkv')
    expect(mkv?.delivery).toBe('remux')
  })

  it('remuxes into mp4 when the source has no mp4 stream', () => {
    const webmOnly = youtubeLike.filter((x) => x.ext === 'webm')
    const opt = buildDownloadOptions({ formats: webmOnly, duration: 300 }).find((o) => o.key === 'video:1080p:mp4')
    expect(opt).toMatchObject({ delivery: 'remux', formatSelector: '248+251' })
  })

  it('treats vertical video by its short side', () => {
    const vertical = [f({ id: 'v', ext: 'mp4', vcodec: 'avc1', acodec: 'mp4a', width: 1080, height: 1920 })]
    const opt = buildDownloadOptions({ formats: vertical, duration: 30 }).find((o) => o.key === 'video:1080p:mp4')
    expect(opt).toMatchObject({ formatSelector: 'v', requiresMerge: false, resolution: 1080 })
  })

  it('never offers mp3 bitrates above the source bitrate', () => {
    const k = keys(youtubeLike)
    expect(k).toContain('audio:128k:mp3')
    expect(k).not.toContain('audio:192k:mp3')
    expect(k).not.toContain('audio:320k:mp3')
  })

  it('estimates fixed-bitrate mp3 size from duration and leaves VBR unknown', () => {
    const opts = buildDownloadOptions({ formats: youtubeLike, duration: 300 })
    expect(opts.find((o) => o.key === 'audio:128k:mp3')?.estimatedBytes).toBe(4_800_000)
    expect(opts.find((o) => o.key === 'audio:best:mp3')?.estimatedBytes).toBeNull()
  })

  it('offers m4a natively when the source has it, otherwise as a conversion', () => {
    expect(buildDownloadOptions({ formats: youtubeLike, duration: 1 }).find((o) => o.key === 'audio:best:m4a')?.delivery).toBe('native')
    const noM4a = youtubeLike.filter((x) => x.ext !== 'm4a')
    expect(buildDownloadOptions({ formats: noM4a, duration: 1 }).find((o) => o.key === 'audio:best:m4a')?.delivery).toBe('convert')
  })

  it('returns no video options for audio-only media', () => {
    const k = keys([f({ id: 'a', ext: 'mp3', acodec: 'mp3', abr: 320 })])
    expect(k.some((x) => x.startsWith('video:'))).toBe(false)
    expect(k).toContain('audio:320k:mp3')
  })

  it('offers "Best available" for a direct file without known dimensions', () => {
    const k = keys([f({ id: '0', ext: 'mp4', vcodec: 'unknown', acodec: 'unknown' })])
    expect(k).toContain('video:best:mp4')
    expect(k).not.toContain('video:1080p:mp4')
  })

  it('returns nothing when there are no usable formats', () => {
    expect(keys([])).toEqual([])
  })
})
