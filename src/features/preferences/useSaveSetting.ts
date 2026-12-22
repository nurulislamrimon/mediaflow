import { usePreferencesStore } from '@/stores/preferences.store'
import { useUiStore } from '@/stores/ui.store'
import { toAppError } from '@/types/errors'
import type { Settings } from '@/types/settings'

/** Saves a patch and reports failures as a toast. */
export function useSaveSetting() {
  const update = usePreferencesStore((s) => s.update)
  const toast = useUiStore((s) => s.toast)
  return async (patch: Partial<Settings>) => {
    try {
      await update(patch)
    } catch (e) {
      toast('error', `Couldn’t save setting: ${toAppError(e).message}`)
    }
  }
}
