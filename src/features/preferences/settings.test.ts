import { expect, it } from 'vitest'
import { DEFAULT_SETTINGS, validateSettings } from './settings'

it('accepts the defaults', () => {
  expect(validateSettings(DEFAULT_SETTINGS)).toEqual({})
})

it('rejects out-of-range numbers, bad templates and bad proxies', () => {
  const errors = validateSettings({ ...DEFAULT_SETTINGS, maxConcurrentDownloads: 0, retryAttempts: 2.5, filenameTemplate: 'a/b', proxy: 'localhost:8080' })
  expect(Object.keys(errors).sort()).toEqual(['filenameTemplate', 'maxConcurrentDownloads', 'proxy', 'retryAttempts'])
})

it('accepts socks5 and http proxies', () => {
  expect(validateSettings({ ...DEFAULT_SETTINGS, proxy: 'socks5://127.0.0.1:1080' })).toEqual({})
  expect(validateSettings({ ...DEFAULT_SETTINGS, proxy: 'http://proxy.local:3128' })).toEqual({})
})
