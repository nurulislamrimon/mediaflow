import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { services } from '@/services'
import { useUiStore } from '@/stores/ui.store'

/**
 * Ctrl/Cmd+N new download · Ctrl/Cmd+, settings · Ctrl/Cmd+F search current page · Ctrl/Cmd+Q quit.
 * Ctrl+F only takes over when the page has a search box (marked with data-page-search).
 */
export function useGlobalShortcuts(): void {
  const navigate = useNavigate()
  const setAddDialogOpen = useUiStore((s) => s.setAddDialogOpen)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return
      const key = e.key.toLowerCase()
      if (key === 'n') {
        e.preventDefault()
        setAddDialogOpen(true)
      } else if (key === ',') {
        e.preventDefault()
        navigate('/settings')
      } else if (key === 'f') {
        const search = document.querySelector<HTMLInputElement>('[data-page-search]')
        if (search) {
          e.preventDefault()
          search.focus()
          search.select()
        }
      } else if (key === 'q') {
        e.preventDefault()
        void services.system.quit()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [navigate, setAddDialogOpen])
}
