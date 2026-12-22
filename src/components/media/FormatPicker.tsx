import { Film, Music } from 'lucide-react'
import { ChoiceGroup } from '@/components/common/ChoiceGroup'
import { kindsOf, optionsFor, qualitiesOf, type Selection } from '@/features/media-analysis/selection'
import type { Container, DownloadOption, MediaKind } from '@/types/media'
import { cn } from '@/utils/cn'
import { formatBytes } from '@/utils/format'
import { DELIVERY_HINT, DELIVERY_LABEL, containerLabel, qualityLabel } from '@/utils/labels'

interface Props {
  options: DownloadOption[]
  selected: DownloadOption
  onSelect: (wish: Partial<Selection>) => void
}

const sizeText = (o: DownloadOption) => (o.estimatedBytes == null ? null : `${o.estimateIsApprox ? '~' : ''}${formatBytes(o.estimatedBytes)}`)

export function FormatPicker({ options, selected, onSelect }: Props) {
  const kinds = kindsOf(options)
  const containers = optionsFor(options, selected.kind, selected.quality)

  return (
    <div className="space-y-5">
      <div role="radiogroup" aria-label="Download type" className="inline-flex rounded-lg border border-border bg-surface-muted p-1">
        {(['video', 'audio'] as MediaKind[]).map((k) => {
          const available = kinds.includes(k)
          const Icon = k === 'video' ? Film : Music
          return (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={selected.kind === k}
              disabled={!available}
              title={available ? undefined : `No ${k} streams available`}
              onClick={() => onSelect({ kind: k })}
              className={cn(
                'flex h-8 items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40',
                selected.kind === k ? 'bg-surface text-heading shadow-card' : 'text-muted hover:text-heading',
              )}
            >
              <Icon className="size-4" aria-hidden />
              {k === 'video' ? 'Video' : 'Audio only'}
            </button>
          )
        })}
      </div>

      <ChoiceGroup
        label="Quality"
        value={selected.quality}
        onChange={(quality) => onSelect({ kind: selected.kind, quality, container: selected.container })}
        choices={qualitiesOf(options, selected.kind).map((q) => {
          const sample = optionsFor(options, selected.kind, q)[0]
          return {
            value: q,
            label: qualityLabel(q),
            detail: sample?.kind === 'video' && sample.resolution && q === 'best' ? `${sample.resolution}p` : undefined,
          }
        })}
      />

      <ChoiceGroup<Container>
        label="Format"
        value={selected.container}
        onChange={(container) => onSelect({ kind: selected.kind, quality: selected.quality, container })}
        choices={containers.map((o) => ({
          value: o.container,
          label: containerLabel(o.container),
          detail: [DELIVERY_LABEL[o.delivery], sizeText(o)].filter(Boolean).join(' · '),
        }))}
      />

      <p className="text-xs text-muted">
        <span className="font-medium text-heading">{DELIVERY_LABEL[selected.delivery]}:</span> {DELIVERY_HINT[selected.delivery]}
        {selected.estimatedBytes == null && ' The final size isn’t known until the download starts.'}
        {selected.estimatedBytes != null && selected.estimateIsApprox && ' Size is an estimate.'}
      </p>
    </div>
  )
}
