export type AppErrorCode =
  | 'invalid_url'
  | 'unsupported_source'
  | 'playlist_unsupported'
  | 'network'
  | 'unavailable'
  | 'drm_protected'
  | 'insufficient_storage'
  | 'permission_denied'
  | 'unsupported_format'
  | 'interrupted'
  | 'file_missing'
  | 'engine_missing'
  | 'unknown'

/** Error shape shared by the backend (serialised from Rust) and the frontend. */
export interface AppError {
  code: AppErrorCode
  message: string
  /** Raw tool output, shown in the details view only. */
  detail?: string | null
}

export function isAppError(value: unknown): value is AppError {
  return typeof value === 'object' && value !== null && 'code' in value && 'message' in value
}

export function toAppError(value: unknown): AppError {
  if (isAppError(value)) return value
  if (value instanceof Error) return { code: 'unknown', message: value.message }
  return { code: 'unknown', message: typeof value === 'string' ? value : 'Something went wrong.' }
}
