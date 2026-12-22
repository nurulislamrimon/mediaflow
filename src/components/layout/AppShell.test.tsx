import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { useUiStore } from '@/stores/ui.store'
import { renderApp } from '@/test/renderApp'

describe('AppShell', () => {
  beforeEach(() => useUiStore.setState({ sidebarCollapsed: false }))

  it('navigates between pages from the sidebar and marks the active item', async () => {
    const { user } = renderApp()
    expect(screen.getByRole('heading', { level: 1, name: 'Welcome back' })).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Downloads' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Downloads' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Downloads' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current')
  })

  it('shows the engine status and app version', async () => {
    renderApp()
    expect(await screen.findByText('Prototype engine')).toBeInTheDocument()
    expect(screen.getByText(/^Version \d+\.\d+\.\d+/)).toBeInTheDocument()
  })

  it('collapses the sidebar to icon-only links that keep accessible names', async () => {
    const { user } = renderApp()
    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }))

    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('MediaFlow')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Settings' })).toBeInTheDocument()
  })

  it('renders unknown routes as an error inside the shell', async () => {
    renderApp('/does-not-exist')
    expect(await screen.findByText('This page ran into a problem')).toBeInTheDocument()
    expect(screen.getByText('404 Page not found')).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument()
  })
})
