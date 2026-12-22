import { useMemo } from 'react'
import { services } from '@/services'
import { useDownloadStore } from '@/stores/download.store'
import { useUiStore } from '@/stores/ui.store'
import type { DownloadTask } from '@/types/download'
import { toAppError } from '@/types/errors'

/** User-level download actions: confirmations for destructive ones and error toasts for all. */
export function useDownloadActions() {
  const store = useDownloadStore.getState
  const { confirm, toast } = useUiStore.getState()

  return useMemo(() => {
    const run = async (fn: () => Promise<unknown>) => {
      try {
        await fn()
      } catch (e) {
        toast('error', toAppError(e).message)
      }
    }

    return {
      pause: (t: DownloadTask) => run(() => store().pause(t.id)),
      resume: (t: DownloadTask) => run(() => store().resume(t.id)),
      retry: (t: DownloadTask) => run(() => store().retry(t.id)),
      openFile: (t: DownloadTask) => run(() => services.system.openFile(t.id)),
      openFolder: (t: DownloadTask) => run(() => services.system.revealFile(t.id)),
      async cancel(t: DownloadTask) {
        const { confirmed } = await confirm({
          title: 'Cancel download?',
          message: `“${t.request.title}” will stop and its partial data will be deleted.`,
          confirmLabel: 'Cancel download',
          destructive: true,
        })
        if (confirmed) await run(() => store().cancel(t.id))
      },
      async remove(t: DownloadTask) {
        const hasFile = t.status === 'completed' && t.fileExists
        const { confirmed, checked } = await confirm({
          title: 'Remove from list?',
          message: `“${t.request.title}” will be removed from MediaFlow.`,
          confirmLabel: 'Remove',
          destructive: true,
          checkboxLabel: hasFile ? 'Also delete the downloaded file' : undefined,
        })
        if (confirmed) await run(() => store().remove(t.id, hasFile && checked))
      },
      pauseAll: () => run(() => store().pauseAll()),
      resumeAll: () => run(() => store().resumeAll()),
    }
  }, [confirm, store, toast])
}
