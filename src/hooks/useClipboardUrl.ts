import { useEffect, useState } from 'react'
import { services } from '@/services'
import { usePreferencesStore } from '@/stores/preferences.store'
import { looksLikeUrl } from '@/utils/url'

/**
 * Optional clipboard detection: when enabled in settings, reads the clipboard locally each
 * time the window gains focus and exposes a URL if it holds one. Nothing is sent anywhere.
 */
export function useClipboardUrl(): { url: string | null; dismiss: () => void } {
  const enabled = usePreferencesStore((s) => s.settings?.clipboardMonitoring ?? false)
  const [url, setUrl] = useState<string | null>(null)
  const [dismissed, setDismissed] = useState<string | null>(null)

  useEffect(() => {
    if (!enabled) return
    const check = () => {
      void services.system.readClipboardText().then((text) => setUrl(text && looksLikeUrl(text) ? text.trim() : null))
    }
    check()
    window.addEventListener('focus', check)
    return () => window.removeEventListener('focus', check)
  }, [enabled])

  return { url: enabled && url && url !== dismissed ? url : null, dismiss: () => setDismissed(url) }
}
