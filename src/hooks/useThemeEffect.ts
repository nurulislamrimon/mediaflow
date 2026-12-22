import { useEffect } from 'react'
import { useMediaQuery } from './useMediaQuery'

import type { ThemePreference } from '@/types/settings'

/** Writes the resolved theme to <html data-theme>, which the design tokens key off. */
export function useThemeEffect(preference: ThemePreference): void {
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)')
  const resolved = preference === 'system' ? (systemDark ? 'dark' : 'light') : preference

  useEffect(() => {
    document.documentElement.dataset.theme = resolved
  }, [resolved])
}
