import { isTauri } from '@tauri-apps/api/core'
import { createMockServices } from './mock'
import { createTauriServices } from './tauri'
import type { Services } from './types'

export type * from './types'

/**
 * The only place implementations are chosen. The desktop app always gets the Tauri services;
 * the mock exists for tests and for working on the UI in a plain browser (`npm run dev`).
 */
export const services: Services = isTauri() ? createTauriServices() : createMockServices()
