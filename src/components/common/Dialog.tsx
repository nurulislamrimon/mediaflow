import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { cn } from '@/utils/cn'

interface DialogProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  /** `drawer` slides in from the right edge. */
  variant?: 'modal' | 'drawer'
  className?: string
}

/**
 * Native <dialog> in modal mode: the browser provides the focus trap, inert background,
 * Escape to close and focus restoration, so none of that is reimplemented here.
 */
export function Dialog({ open, onClose, title, description, children, footer, variant = 'modal', className }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) el.showModal?.()
    if (!open && el.open) el.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className={cn(
        'border border-border bg-surface p-0 text-text shadow-xl backdrop:bg-slate-900/40',
        variant === 'modal'
          ? 'm-auto w-[min(32rem,calc(100vw-2rem))] rounded-xl'
          : 'my-0 mr-0 ml-auto h-full max-h-none w-[min(28rem,100vw)] rounded-none border-y-0 border-r-0',
        className,
      )}
    >
      {open && (
        <div className={cn('flex flex-col', variant === 'drawer' ? 'h-full' : 'max-h-[calc(100vh-2rem)]')}>
          <header className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-heading">{title}</h2>
              {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="-mr-1 flex size-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface-hover hover:text-heading"
            >
              <X className="size-4" aria-hidden />
            </button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {footer && <footer className="flex justify-end gap-2 border-t border-border px-5 py-3">{footer}</footer>}
        </div>
      )}
    </dialog>
  )
}
