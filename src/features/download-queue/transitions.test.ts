import { describe, expect, it } from 'vitest'
import { canPerform, nextStatus } from './transitions'

describe('download status transitions', () => {
  it('maps actions to their target status', () => {
    expect(nextStatus('downloading', 'pause')).toBe('paused')
    expect(nextStatus('queued', 'pause')).toBe('paused')
    expect(nextStatus('paused', 'resume')).toBe('queued')
    expect(nextStatus('downloading', 'cancel')).toBe('cancelled')
    expect(nextStatus('failed', 'retry')).toBe('queued')
    expect(nextStatus('cancelled', 'retry')).toBe('queued')
  })

  it('rejects invalid transitions', () => {
    expect(nextStatus('completed', 'pause')).toBeNull()
    expect(nextStatus('completed', 'retry')).toBeNull()
    expect(nextStatus('downloading', 'resume')).toBeNull()
    expect(nextStatus('failed', 'cancel')).toBeNull()
  })

  it('only allows removing a task that is not running', () => {
    expect(canPerform({ status: 'downloading', fileExists: false }, 'remove')).toBe(false)
    expect(canPerform({ status: 'completed', fileExists: true }, 'remove')).toBe(true)
  })

  it('only allows opening completed files that still exist', () => {
    expect(canPerform({ status: 'completed', fileExists: true }, 'openFile')).toBe(true)
    expect(canPerform({ status: 'completed', fileExists: false }, 'openFile')).toBe(false)
    expect(canPerform({ status: 'failed', fileExists: true }, 'openFolder')).toBe(false)
  })
})
