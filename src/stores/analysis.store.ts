import { create } from 'zustand'
import { services } from '@/services'
import { toAppError, type AppError } from '@/types/errors'
import type { MediaInfo } from '@/types/media'
import { validateMediaUrl } from '@/utils/url'

interface AnalysisState {
  status: 'idle' | 'analyzing' | 'ready' | 'error'
  url: string
  media: MediaInfo | null
  error: AppError | null
  /** Resolves true when media is ready to configure. */
  analyze: (input: string) => Promise<boolean>
  reset: () => void
}

let requestSeq = 0

export const useAnalysisStore = create<AnalysisState>()((set) => ({
  status: 'idle',
  url: '',
  media: null,
  error: null,
  async analyze(input) {
    const valid = validateMediaUrl(input)
    if (!valid.ok) {
      set({ status: 'error', error: { code: 'invalid_url', message: valid.reason }, media: null })
      return false
    }
    const id = ++requestSeq
    set({ status: 'analyzing', url: valid.url, error: null, media: null })
    try {
      const media = await services.analysis.analyzeUrl(valid.url)
      if (id !== requestSeq) return false // superseded by a newer request
      set({ status: 'ready', media })
      return true
    } catch (e) {
      if (id !== requestSeq) return false
      set({ status: 'error', error: toAppError(e) })
      return false
    }
  },
  reset: () => {
    requestSeq++
    set({ status: 'idle', url: '', media: null, error: null })
  },
}))
