import { useEffect } from 'react'
import { Outlet } from 'react-router'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { Toaster } from '@/components/common/Toaster'
import { DownloadDetailsDrawer } from '@/components/download/DownloadDetailsDrawer'
import { AddDownloadDialog } from '@/components/media/AddDownloadDialog'
import { useAutoCollapseSidebar } from '@/hooks/useAutoCollapseSidebar'
import { useGlobalShortcuts } from '@/hooks/useGlobalShortcuts'
import { useDownloadStore } from '@/stores/download.store'
import { useEngineStore } from '@/stores/engine.store'
import { usePreferencesStore } from '@/stores/preferences.store'
import { Sidebar } from './Sidebar'

export function AppShell() {
  useAutoCollapseSidebar()
  useGlobalShortcuts()

  useEffect(() => {
    void usePreferencesStore.getState().load()
    void useEngineStore.getState().refresh()
    return useDownloadStore.getState().init()
  }, [])

  return (
    <div className="flex h-full overflow-hidden">
      <Sidebar />
      <main className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-5xl px-6 py-6 lg:px-8">
          <Outlet />
        </div>
      </main>
      <AddDownloadDialog />
      <DownloadDetailsDrawer />
      <ConfirmDialog />
      <Toaster />
    </div>
  )
}
