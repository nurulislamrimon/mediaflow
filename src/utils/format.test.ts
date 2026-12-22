import { describe, expect, it } from 'vitest'
import { formatBytes, formatDuration, formatEta, formatPercent, formatSpeed } from './format'

describe('format', () => {
  it('formats bytes with binary units', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(1536)).toBe('1.5 KB')
    expect(formatBytes(250 * 1024 * 1024)).toBe('250 MB')
    expect(formatBytes(null)).toBe('—')
    expect(formatSpeed(2 * 1024 * 1024)).toBe('2.0 MB/s')
  })

  it('formats durations and ETAs', () => {
    expect(formatDuration(75)).toBe('1:15')
    expect(formatDuration(3725)).toBe('1:02:05')
    expect(formatDuration(null)).toBe('—')
    expect(formatEta(45)).toBe('45s left')
    expect(formatEta(185)).toBe('3m left')
    expect(formatEta(3900)).toBe('1h 5m left')
    expect(formatEta(null)).toBeNull()
  })

  it('clamps percentages', () => {
    expect(formatPercent(0.456)).toBe('45%')
    expect(formatPercent(1.2)).toBe('100%')
  })
})
