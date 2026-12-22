import { RouterProvider } from 'react-router'
import { useThemeEffect } from '@/hooks/useThemeEffect'
import { usePreferencesStore } from '@/stores/preferences.store'
import { router } from './router'

export function App() {
  useThemeEffect(usePreferencesStore((s) => s.settings?.theme ?? 'system'))
  return <RouterProvider router={router} />
}
