import { ClipboardPaste, Link2, LoaderCircle, Search, X } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { Button } from '@/components/common/Button'
import { ERROR_COPY } from '@/features/errors/errorCopy'
import { useClipboardUrl } from '@/hooks/useClipboardUrl'
import { services } from '@/services'
import { useAnalysisStore } from '@/stores/analysis.store'
import { cn } from '@/utils/cn'

interface UrlFormProps {
  /** Called after a successful analysis. */
  onAnalyzed: () => void
  autoFocus?: boolean
  size?: 'lg' | 'md'
}

/** URL field with paste/clear/analyze. Never starts a download by itself. */
export function UrlForm({ onAnalyzed, autoFocus, size = 'lg' }: UrlFormProps) {
  const [value, setValue] = useState('')
  const { status, error, analyze } = useAnalysisStore()
  const clipboard = useClipboardUrl()
  const errorId = useId()
  const analyzing = status === 'analyzing'
  const shownError = status === 'error' ? error : null

  const submit = async (e?: FormEvent, input = value) => {
    e?.preventDefault()
    if (await analyze(input)) onAnalyzed()
  }

  const paste = async () => {
    const text = await services.system.readClipboardText()
    if (text) setValue(text.trim())
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className={cn('flex flex-col gap-2 sm:flex-row', size === 'lg' && 'sm:gap-3')}>
        <div
          className={cn(
            'flex min-w-0 flex-1 items-center gap-2 rounded-xl border bg-surface pr-1.5 pl-3.5 transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25',
            shownError ? 'border-danger' : 'border-border hover:border-border-strong',
            size === 'lg' ? 'h-12' : 'h-10',
          )}
        >
          <Link2 className="size-4 shrink-0 text-muted" aria-hidden />
          <input
            type="url"
            inputMode="url"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Paste a video or audio link"
            aria-label="Media link"
            aria-invalid={!!shownError}
            aria-describedby={shownError ? errorId : undefined}
            autoFocus={autoFocus}
            spellCheck={false}
            disabled={analyzing}
            className="h-full min-w-0 flex-1 bg-transparent text-sm text-heading outline-none placeholder:text-muted/70"
          />
          {value ? (
            <Button size="sm" variant="ghost" onClick={() => setValue('')} aria-label="Clear link" disabled={analyzing}>
              <X aria-hidden />
            </Button>
          ) : (
            <Button size="sm" variant="ghost" onClick={paste} disabled={analyzing}>
              <ClipboardPaste aria-hidden />
              Paste
            </Button>
          )}
        </div>
        <Button type="submit" variant="primary" className={size === 'lg' ? 'h-12 px-5' : 'h-10'} disabled={analyzing || !value.trim()}>
          {analyzing ? <LoaderCircle className="animate-spin" aria-hidden /> : <Search aria-hidden />}
          {analyzing ? 'Analyzing…' : 'Analyze'}
        </Button>
      </div>

      {shownError && (
        <div id={errorId} role="alert" className="mt-2 text-sm">
          <span className="font-medium text-danger">{ERROR_COPY[shownError.code].title}. </span>
          <span className="text-heading">{shownError.message} </span>
          <span className="text-muted">{ERROR_COPY[shownError.code].hint}</span>
        </div>
      )}

      {clipboard.url && clipboard.url !== value && !analyzing && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted" role="status">
          <span className="size-1.5 rounded-full bg-accent" aria-hidden />
          <span>Link found in clipboard:</span>
          <span className="max-w-64 truncate text-heading">{clipboard.url}</span>
          <button type="button" className="font-medium text-primary-strong hover:underline dark:text-primary" onClick={() => setValue(clipboard.url ?? '')}>
            Use it
          </button>
          <button type="button" className="hover:text-heading" onClick={clipboard.dismiss}>
            Dismiss
          </button>
        </div>
      )}
    </form>
  )
}
