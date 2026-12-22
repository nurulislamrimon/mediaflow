import { useEffect } from 'react'
import { SIDEBAR_COLLAPSE_BREAKPOINT } from '@/config/app'
import { useUiStore } from '@/stores/ui.store'
import { useMediaQuery } from './useMediaQuery'

/** Collapses the sidebar when the window gets narrow; the user can still toggle it in between. */
export function useAutoCollapseSidebar(): void {
  const isNarrow = useMediaQuery(`(max-width: ${SIDEBAR_COLLAPSE_BREAKPOINT - 1}px)`)
  const setSidebarCollapsed = useUiStore((s) => s.setSidebarCollapsed)

  useEffect(() => {
    setSidebarCollapsed(isNarrow)
  }, [isNarrow, setSidebarCollapsed])
}
