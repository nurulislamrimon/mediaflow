import { useRef, type KeyboardEvent } from 'react'
import { cn } from '@/utils/cn'

export interface TabItem<T extends string> {
  value: T
  label: string
  count?: number
}

interface TabsProps<T extends string> {
  label: string
  items: ReadonlyArray<TabItem<T>>
  value: T
  onChange: (value: T) => void
}

/** WAI-ARIA tabs with arrow-key navigation. The panel is rendered by the caller. */
export function Tabs<T extends string>({ label, items, value, onChange }: TabsProps<T>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([])

  const onKeyDown = (e: KeyboardEvent, index: number) => {
    const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!delta) return
    e.preventDefault()
    const next = (index + delta + items.length) % items.length
    const item = items[next]
    if (!item) return
    onChange(item.value)
    refs.current[next]?.focus()
  }

  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto overflow-y-hidden border-b border-border">
      {items.map((item, i) => {
        const selected = item.value === value
        return (
          <button
            key={item.value}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              '-mb-px flex h-9 shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors',
              selected ? 'border-primary text-heading' : 'border-transparent text-muted hover:text-heading',
            )}
          >
            {item.label}
            {item.count != null && (
              <span className={cn('rounded-full px-1.5 text-xs tabular-nums', selected ? 'bg-primary-soft text-primary-strong dark:text-primary' : 'bg-surface-hover text-muted')}>
                {item.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
