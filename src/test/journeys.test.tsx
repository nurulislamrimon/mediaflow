import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { services } from '@/services'
import { useAnalysisStore } from '@/stores/analysis.store'
import { useDownloadStore } from '@/stores/download.store'
import { usePreferencesStore } from '@/stores/preferences.store'
import { renderApp } from './renderApp'

async function analyze(user: ReturnType<typeof renderApp>['user'], url: string) {
  await user.type(screen.getByRole('textbox', { name: 'Media link' }), url)
  await user.click(screen.getByRole('button', { name: 'Analyze' }))
}

describe('primary journeys', () => {
  beforeEach(async () => {
    useAnalysisStore.getState().reset()
    for (const t of await services.downloads.list()) {
      if (t.status === 'downloading') await services.downloads.cancel(t.id)
      await services.downloads.remove(t.id, false)
    }
    await services.settings.reset()
  })

  it('analyzes a link, picks a format and downloads it to completion', async () => {
    const { user } = renderApp()
    await analyze(user, 'https://www.youtube.com/watch?v=abc')

    expect(await screen.findByRole('heading', { name: 'Choose format' })).toBeInTheDocument()
    // Only real tiers from the source are offered.
    expect(screen.getByRole('radio', { name: '1080p' })).toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: '360p' })).toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: '720p' }))
    await user.click(screen.getByRole('radio', { name: /^MKV/ }))
    await user.click(screen.getByRole('button', { name: /Download now/ }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Downloads' })).toBeInTheDocument()
    const row = await screen.findByText('Exploring the Faroe Islands — A Slow Travel Film')
    expect(within(row.closest('li')!).getByText(/MKV · 720p/)).toBeInTheDocument()
    await waitFor(() => expect(within(row.closest('li')!).getByText('Completed')).toBeInTheDocument())
  })

  it('shows validation for an invalid link without calling the backend', async () => {
    const { user } = renderApp()
    await analyze(user, 'not a link')
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid link')
    expect(screen.queryByRole('heading', { name: 'Choose format' })).not.toBeInTheDocument()
  })

  it('explains unsupported sources with a recovery hint', async () => {
    const { user } = renderApp()
    await analyze(user, 'https://unsupported.example.com/v/1')
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Website not supported')
    expect(alert).toHaveTextContent('Try a direct link')
  })

  it('offers only audio for audio-only sources', async () => {
    const { user } = renderApp()
    await analyze(user, 'https://soundcloud.com/a/b')
    await screen.findByRole('heading', { name: 'Choose format' })
    expect(screen.getByRole('radio', { name: 'Video' })).toBeDisabled()
    expect(screen.getByRole('radio', { name: /Audio only/ })).toHaveAttribute('aria-checked', 'true')
  })

  it('asks before cancelling and before removing', async () => {
    await services.settings.update({ maxConcurrentDownloads: 1 })
    await usePreferencesStore.getState().load()
    const { user } = renderApp('/downloads')
    const { makeRequest } = await import('./factories')
    const running = await useDownloadStore.getState().create(makeRequest({ title: 'Running one', expectedBytes: 1e15 }), false)
    await useDownloadStore.getState().create(makeRequest({ title: 'Waiting one', expectedBytes: 1e15 }), false)

    await user.click(await screen.findByRole('button', { name: 'Cancel: Waiting one' }))
    const dialog = await screen.findByRole('dialog', { name: 'Cancel download?' })
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.getByText('Waiting one')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remove: Running one' })).not.toBeInTheDocument() // running work can't be removed

    await services.downloads.pause(running.id)

    await user.click(screen.getByRole('button', { name: 'Remove: Running one' }))
    await user.click(within(await screen.findByRole('dialog', { name: 'Remove from list?' })).getByRole('button', { name: 'Remove' }))
    await waitFor(() => expect(screen.queryByText('Running one')).not.toBeInTheDocument())
  })

  it('opens the add-download dialog with Ctrl+N', async () => {
    const { user } = renderApp('/history')
    await user.keyboard('{Control>}n{/Control}')
    expect(await screen.findByRole('dialog', { name: 'New download' })).toBeInTheDocument()
  })
})

describe('queue behaviour', () => {
  it('runs no more than the concurrency limit and resumes paused work', async () => {
    await services.settings.update({ maxConcurrentDownloads: 1 })
    const { makeRequest } = await import('./factories')
    const slow = makeRequest({ expectedBytes: 1e15 }) // effectively never finishes in the test
    const a = await services.downloads.create({ ...slow, title: 'A' }, false)
    const b = await services.downloads.create({ ...slow, title: 'B' }, false)

    const status = async (id: string) => (await services.downloads.list()).find((t) => t.id === id)?.status
    expect(await status(a.id)).toBe('downloading')
    expect(await status(b.id)).toBe('queued')

    await services.downloads.pause(a.id)
    expect(await status(a.id)).toBe('paused')
    expect(await status(b.id)).toBe('downloading')

    await services.downloads.resume(a.id)
    expect(await status(a.id)).toBe('queued')

    const c = await services.downloads.create({ ...slow, title: 'C' }, true)
    await services.downloads.cancel(b.id)
    expect(await status(c.id)).toBe('downloading') // priority jumps the queue
    await services.downloads.pauseAll()
    expect((await services.downloads.list()).filter((t) => t.status === 'downloading')).toHaveLength(0)
  })
})

describe('settings persistence', () => {
  it('saves through the settings service and survives a store reload', async () => {
    const { user } = renderApp('/settings')
    const field = await screen.findByLabelText('Simultaneous downloads')
    await user.clear(field)
    await user.type(field, '5{Enter}')
    await waitFor(async () => expect((await services.settings.get()).maxConcurrentDownloads).toBe(5))

    usePreferencesStore.setState({ settings: null })
    await usePreferencesStore.getState().load()
    expect(usePreferencesStore.getState().settings?.maxConcurrentDownloads).toBe(5)
  })

  it('rejects invalid values without saving', async () => {
    const { user } = renderApp('/settings')
    const field = await screen.findByLabelText('Simultaneous downloads')
    await user.clear(field)
    await user.type(field, '50{Enter}')
    expect(await screen.findByText('Enter a whole number from 1 to 10.')).toBeInTheDocument()
    expect((await services.settings.get()).maxConcurrentDownloads).not.toBe(50)
  })
})
