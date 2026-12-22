import { create } from 'zustand'
import { services } from '@/services'
import type { EngineStatus } from '@/types/engine'

const CHECKING: EngineStatus = {
  state: 'checking', label: 'Checking engine…', mode: 'native', ytDlpVersion: null, ffmpegVersion: null, binDir: null, tempDir: null, logsDir: null, error: null,
}

interface EngineStoreState {
  status: EngineStatus
  updating: boolean
  refresh: () => Promise<void>
  update: () => Promise<void>
}

export const useEngineStore = create<EngineStoreState>()((set) => ({
  status: CHECKING,
  updating: false,
  async refresh() {
    try {
      set({ status: await services.engine.getStatus() })
    } catch (e) {
      set({ status: { ...CHECKING, state: 'unavailable', label: 'Engine unavailable', error: e instanceof Error ? e.message : String((e as { message?: string }).message ?? e) } })
    }
  },
  async update() {
    set({ updating: true })
    try {
      set({ status: await services.engine.update() })
    } finally {
      set({ updating: false })
    }
  },
}))
