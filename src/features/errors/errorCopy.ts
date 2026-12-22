import type { AppErrorCode } from '@/types/errors'

export interface ErrorCopy {
  title: string
  hint: string
}

/** User-facing wording per error code. Backend messages add specifics; this adds the recovery hint. */
export const ERROR_COPY: Record<AppErrorCode, ErrorCopy> = {
  invalid_url: { title: 'Invalid link', hint: 'Check the address and try again.' },
  unsupported_source: { title: 'Website not supported', hint: 'Try a direct link to the video page, or a different site.' },
  playlist_unsupported: { title: 'Playlists aren’t supported yet', hint: 'Open a single video from the playlist and paste its link.' },
  network: { title: 'Network problem', hint: 'Check your internet connection or proxy settings, then retry.' },
  unavailable: { title: 'Media unavailable', hint: 'It may be private, removed, age-restricted or blocked in your region.' },
  drm_protected: { title: 'Protected content', hint: 'This media is DRM-protected. MediaFlow doesn’t bypass copy protection.' },
  insufficient_storage: { title: 'Not enough disk space', hint: 'Free up space or choose another download folder, then retry.' },
  permission_denied: { title: 'Can’t write to folder', hint: 'Choose a download folder you have permission to write to.' },
  unsupported_format: { title: 'Format not available', hint: 'Pick a different quality or format.' },
  interrupted: { title: 'Download interrupted', hint: 'Resume to continue from where it stopped.' },
  file_missing: { title: 'File not found', hint: 'It was moved or deleted. Download it again if you still need it.' },
  engine_missing: { title: 'Download engine missing', hint: 'Reinstall MediaFlow to restore its bundled tools.' },
  unknown: { title: 'Something went wrong', hint: 'Retry, and check the logs in Settings → Advanced if it keeps failing.' },
}
