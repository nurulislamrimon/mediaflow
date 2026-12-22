import { describe, expect, it } from 'vitest'
import { looksLikeUrl, validateMediaUrl } from './url'

describe('validateMediaUrl', () => {
  it('accepts http(s) links and normalises missing schemes', () => {
    expect(validateMediaUrl(' https://www.youtube.com/watch?v=abc ')).toEqual({ ok: true, url: 'https://www.youtube.com/watch?v=abc' })
    expect(validateMediaUrl('vimeo.com/123')).toEqual({ ok: true, url: 'https://vimeo.com/123' })
  })

  it.each(['', '   ', 'hello', 'ftp://x.com/a', 'javascript:alert(1)', 'file:///etc/passwd'])('rejects %j', (input) => {
    expect(validateMediaUrl(input).ok).toBe(false)
  })
})

it('looksLikeUrl only matches a lone http(s) url', () => {
  expect(looksLikeUrl('https://example.com/v/1')).toBe(true)
  expect(looksLikeUrl('see https://example.com')).toBe(false)
  expect(looksLikeUrl('example.com')).toBe(false)
})
