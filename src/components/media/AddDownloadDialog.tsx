import { useNavigate } from 'react-router'
import { Button } from '@/components/common/Button'
import { Dialog } from '@/components/common/Dialog'
import { useAnalysisStore } from '@/stores/analysis.store'
import { useUiStore } from '@/stores/ui.store'
import { UrlForm } from './UrlForm'

/** Global "new download" entry point (Ctrl/Cmd+N, Downloads page). */
export function AddDownloadDialog() {
  const open = useUiStore((s) => s.addDialogOpen)
  const setOpen = useUiStore((s) => s.setAddDialogOpen)
  const analyzing = useAnalysisStore((s) => s.status === 'analyzing')
  const reset = useAnalysisStore((s) => s.reset)
  const navigate = useNavigate()

  const close = () => {
    if (analyzing) reset()
    setOpen(false)
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      title="New download"
      description="Paste a link and MediaFlow will look up the available formats."
      footer={<Button onClick={close}>Cancel</Button>}
    >
      <UrlForm
        size="md"
        autoFocus
        onAnalyzed={() => {
          setOpen(false)
          navigate('/analyze')
        }}
      />
    </Dialog>
  )
}
