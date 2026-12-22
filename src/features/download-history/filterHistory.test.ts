import { describe, expect, it } from 'vitest'
import { makeTask } from '@/test/factories'
import { DEFAULT_HISTORY_FILTERS, filterHistory, historySources } from './filterHistory'

const NOW = new Date('2026-06-15T12:00:00').getTime()
const DAY = 86_400_000

const tasks = [
  makeTask({ status: 'completed', completedAt: NOW - 1000, filePath: '/d/Alpha.mp4', fileSize: 300, request: { title: 'Alpha', sourceName: 'YouTube' } }),
  makeTask({ status: 'completed', completedAt: NOW - 3 * DAY, filePath: '/d/beta.mp3', fileSize: 100, request: { title: 'Beta talk', sourceName: 'Vimeo' } }),
  makeTask({ status: 'failed', createdAt: NOW - 20 * DAY, request: { title: 'Gamma', sourceName: 'YouTube' } }),
  makeTask({ status: 'downloading', request: { title: 'Active one' } }),
]

const run = (over: Partial<typeof DEFAULT_HISTORY_FILTERS>) =>
  filterHistory(tasks, { ...DEFAULT_HISTORY_FILTERS, ...over }, NOW).map((t) => t.request.title)

describe('filterHistory', () => {
  it('excludes unfinished downloads and sorts newest first by default', () => {
    expect(run({})).toEqual(['Alpha', 'Beta talk', 'Gamma'])
  })

  it('searches title and filename case-insensitively', () => {
    expect(run({ query: 'TALK' })).toEqual(['Beta talk'])
    expect(run({ query: 'beta.mp3' })).toEqual(['Beta talk'])
  })

  it('filters by date range, source and status', () => {
    expect(run({ dateRange: 'today' })).toEqual(['Alpha'])
    expect(run({ dateRange: 'week' })).toEqual(['Alpha', 'Beta talk'])
    expect(run({ source: 'YouTube' })).toEqual(['Alpha', 'Gamma'])
    expect(run({ status: 'failed' })).toEqual(['Gamma'])
  })

  it('sorts by name and size', () => {
    expect(run({ sort: 'name-asc' })).toEqual(['Alpha', 'Beta talk', 'Gamma'])
    expect(run({ sort: 'size-desc' })).toEqual(['Alpha', 'Beta talk', 'Gamma'])
    expect(run({ sort: 'size-asc' })).toEqual(['Gamma', 'Beta talk', 'Alpha'])
  })

  it('lists distinct sources', () => {
    expect(historySources(tasks)).toEqual(['Example', 'Vimeo', 'YouTube'])
  })
})
