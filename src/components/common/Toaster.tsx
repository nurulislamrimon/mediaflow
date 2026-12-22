import { CircleAlert, CircleCheck, Info, X } from 'lucide-react'
import { useUiStore } from '@/stores/ui.store'
import { cn } from '@/utils/cn'

const icons = { info: Info, success: CircleCheck, error: CircleAlert }
const tones = { info: 'text-primary', success: 'text-success', error: 'text-danger' }

export function Toaster() {
  const toasts = useUiStore((s) => s.toasts)
  const dismiss = useUiStore((s) => s.dismissToast)
  return (
    <div aria-live="polite" className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2">
      {toasts.map((t) => {
        const Icon = icons[t.tone]
        return (
          <div key={t.id} role={t.tone === 'error' ? 'alert' : 'status'} className="pointer-events-auto flex items-start gap-3 rounded-xl border border-border bg-surface px-4 py-3 shadow-lg">
            <Icon className={cn('mt-0.5 size-4 shrink-0', tones[t.tone])} aria-hidden />
            <p className="min-w-0 flex-1 text-sm text-heading">{t.message}</p>
            <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss" className="text-muted hover:text-heading">
              <X className="size-4" aria-hidden />
            </button>
          </div>
        )
      })}
    </div>
  )
}
