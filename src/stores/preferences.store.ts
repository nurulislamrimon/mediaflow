import { create } from 'zustand'
import { services } from '@/services'
import { toAppError, type AppError } from '@/types/errors'
import type { Settings } from '@/types/settings'

interface PreferencesState {
  settings: Settings | null
  error: AppError | null
  /** Bumped by reset() so draft inputs can re-initialise. */
  resetCount: number
  load: () => Promise<void>
  update: (patch: Partial<Settings>) => Promise<void>
  reset: () => Promise<void>
}

export const usePreferencesStore = create<PreferencesState>()((set) => ({
  settings: null,
  error: null,
  resetCount: 0,
  async load() {
    try {
      set({ settings: await services.settings.get(), error: null })
    } catch (e) {
      set({ error: toAppError(e) })
    }
  },
  async update(patch) {
    // Persisted by the backend first, so the UI never shows a value that wasn't saved.
    const settings = await services.settings.update(patch)
    if ('launchOnStartup' in patch) await services.system.setLaunchOnStartup(settings.launchOnStartup)
    set((st) => ({ settings, resetCount: st.resetCount + 1 }))
  },
  async reset() {
    const settings = await services.settings.reset()
    await services.system.setLaunchOnStartup(settings.launchOnStartup)
    set({ settings })
  },
}))
