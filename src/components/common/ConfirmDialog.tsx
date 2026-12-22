import { useState } from 'react'
import { useUiStore } from '@/stores/ui.store'
import { Button } from './Button'
import { Checkbox } from './Field'
import { Dialog } from './Dialog'

/** Renders the request from `useUiStore().confirm(...)`. Mounted once at the app root. */
export function ConfirmDialog() {
  const pending = useUiStore((s) => s.pendingConfirm)
  const settle = useUiStore((s) => s.settleConfirm)
  const [checked, setChecked] = useState(false)

  const finish = (confirmed: boolean) => {
    settle(confirmed, checked)
    setChecked(false)
  }

  return (
    <Dialog
      open={!!pending}
      onClose={() => finish(false)}
      title={pending?.title ?? ''}
      footer={
        <>
          <Button onClick={() => finish(false)}>Cancel</Button>
          <Button variant={pending?.destructive ? 'danger' : 'primary'} onClick={() => finish(true)} autoFocus>
            {pending?.confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm">{pending?.message}</p>
      {pending?.checkboxLabel && (
        <Checkbox className="mt-4" label={pending.checkboxLabel} checked={checked} onChange={setChecked} />
      )}
    </Dialog>
  )
}
