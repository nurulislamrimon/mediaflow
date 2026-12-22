import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

export interface Choice<T extends string> {
  value: T
  label: string
  /** Secondary line, e.g. size or "Converted". */
  detail?: ReactNode
}

interface ChoiceGroupProps<T extends string> {
  label: string
  choices: ReadonlyArray<Choice<T>>
  value: T | null
  onChange: (value: T) => void
}

/** Radio group styled as selectable tiles. Only real, selectable options are passed in. */
export function ChoiceGroup<T extends string>({ label, choices, value, onChange }: ChoiceGroupProps<T>) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-heading">{label}</legend>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2">
        {choices.map((c) => (
          <label
            key={c.value}
            className={cn(
              'flex cursor-pointer flex-col rounded-lg border px-3 py-2 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
              value === c.value ? 'border-primary bg-primary-soft' : 'border-border bg-surface hover:border-border-strong',
            )}
          >
            <input type="radio" className="sr-only" name={label} value={c.value} checked={value === c.value} onChange={() => onChange(c.value)} />
            <span className={cn('text-sm font-medium', value === c.value ? 'text-primary-strong dark:text-primary' : 'text-heading')}>{c.label}</span>
            {c.detail && <span className="mt-0.5 text-xs text-muted">{c.detail}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
