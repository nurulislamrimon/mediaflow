import { invoke as tauriInvoke } from '@tauri-apps/api/core'
import { toAppError } from '@/types/errors'

/** Rust commands return `Result<T, AppError>`; normalise every rejection to an AppError. */
export async function invoke<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  try {
    return await tauriInvoke<T>(command, args)
  } catch (e) {
    throw toAppError(e)
  }
}
