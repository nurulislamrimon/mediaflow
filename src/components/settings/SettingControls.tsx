import { useState, type ReactNode } from 'react'
import { Card } from '@/components/common/Card'
import { Field, TextInput } from '@/components/common/Field'
import { validateSettings } from '@/features/preferences/settings'
import { useSaveSetting } from '@/features/preferences/useSaveSetting'
import type { Settings } from '@/types/settings'

export function SettingsSection({ id, title, description, children }: { id: string; title: string; description?: string; children: ReactNode }) {
  return (
    <Card aria-labelledby={id} className="p-5">
      <h2 id={id} className="text-base font-semibold text-heading">
        {title}
      </h2>
      {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
      <div className="mt-5 grid gap-5">{children}</div>
    </Card>
  )
}

type TextKey = { [K in keyof Settings]: Settings[K] extends string | number ? K : never }[keyof Settings]

interface DraftFieldProps {
  settings: Settings
  name: TextKey
  label: string
  hint?: string
  type?: 'text' | 'number'
  suffix?: string
  placeholder?: string
}

/** Text/number setting edited as a draft and saved on blur or Enter, only when valid. */
export function DraftField({ settings, name, label, hint, type = 'text', suffix, placeholder }: DraftFieldProps) {
  const save = useSaveSetting()
  const [draft, setDraft] = useState(String(settings[name]))
  const [error, setError] = useState<string>()

  const commit = () => {
    const value = type === 'number' ? Number(draft) : draft.trim()
    if (value === settings[name]) return setError(undefined)
    const problem = validateSettings({ ...settings, [name]: value })[name]
    setError(problem)
    if (!problem) void save({ [name]: value } as Partial<Settings>)
  }

  return (
    <Field label={label} hint={hint} error={error}>
      {(p) => (
        <div className="flex items-center gap-2">
          <TextInput
            {...p}
            type={type}
            inputMode={type === 'number' ? 'numeric' : undefined}
            value={draft}
            placeholder={placeholder}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => e.key === 'Enter' && commit()}
            className={type === 'number' ? 'w-32' : undefined}
          />
          {suffix && <span className="text-sm text-muted">{suffix}</span>}
        </div>
      )}
    </Field>
  )
}
