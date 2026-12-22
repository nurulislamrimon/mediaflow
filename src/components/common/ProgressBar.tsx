import { cn } from '@/utils/cn'

interface ProgressBarProps {
  value: number
  label: string
  tone?: 'primary' | 'muted' | 'danger' | 'success'
  /** Unknown progress, e.g. while merging streams. */
  indeterminate?: boolean
}

const tones = { primary: 'bg-primary', muted: 'bg-border-strong', danger: 'bg-danger', success: 'bg-success' }

export function ProgressBar({ value, label, tone = 'primary', indeterminate }: ProgressBarProps) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100)
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={indeterminate ? undefined : pct}
      className="h-1.5 w-full overflow-hidden rounded-full bg-surface-hover"
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-300', tones[tone], indeterminate && 'w-1/3 animate-pulse')}
        style={indeterminate ? undefined : { width: `${pct}%` }}
      />
    </div>
  )
}
