import type { MediaInfo, SourceFormat } from '@/types/media'

// Prototype-only sample data. Never imported outside services/mock.

const fmt = (p: Partial<SourceFormat> & { id: string; ext: string }): SourceFormat => ({
  vcodec: null, acodec: null, width: null, height: null, fps: null, abr: null, tbr: null, filesize: null, filesizeApprox: false, ...p,
})

export const VIDEO_FIXTURE: Omit<MediaInfo, 'id' | 'sourceUrl'> = {
  title: 'Exploring the Faroe Islands — A Slow Travel Film',
  thumbnail: null,
  sourceName: 'YouTube',
  duration: 754,
  creator: 'Northbound Films',
  formats: [
    fmt({ id: '137', ext: 'mp4', vcodec: 'avc1.640028', width: 1920, height: 1080, fps: 30, tbr: 4400, filesize: 414_000_000 }),
    fmt({ id: '248', ext: 'webm', vcodec: 'vp9', width: 1920, height: 1080, fps: 30, tbr: 2600, filesize: 245_000_000 }),
    fmt({ id: '136', ext: 'mp4', vcodec: 'avc1.4d401f', width: 1280, height: 720, fps: 30, tbr: 2300, filesize: 216_000_000 }),
    fmt({ id: '247', ext: 'webm', vcodec: 'vp9', width: 1280, height: 720, fps: 30, tbr: 1500, filesize: 141_000_000 }),
    fmt({ id: '135', ext: 'mp4', vcodec: 'avc1.4d401e', width: 854, height: 480, fps: 30, tbr: 1100, filesize: 103_000_000 }),
    fmt({ id: '18', ext: 'mp4', vcodec: 'avc1.42001E', acodec: 'mp4a.40.2', width: 640, height: 360, fps: 30, tbr: 600, filesize: 56_000_000, filesizeApprox: true }),
    fmt({ id: '140', ext: 'm4a', acodec: 'mp4a.40.2', abr: 129, filesize: 12_200_000 }),
    fmt({ id: '251', ext: 'webm', acodec: 'opus', abr: 135, filesize: 12_700_000 }),
  ],
}

export const AUDIO_FIXTURE: Omit<MediaInfo, 'id' | 'sourceUrl'> = {
  title: 'Night Drive (Extended Mix)',
  thumbnail: null,
  sourceName: 'SoundCloud',
  duration: 412,
  creator: 'Lumen Atlas',
  formats: [fmt({ id: 'hls_mp3_1_0', ext: 'mp3', acodec: 'mp3', abr: 320, filesize: null })],
}
