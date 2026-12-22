import { ChevronDown, FolderOpen } from 'lucide-react'
import { Button } from '@/components/common/Button'
import { Checkbox, Field, TextInput } from '@/components/common/Field'
import { supportsThumbnailEmbed, type AdvancedOptions as Options } from '@/features/media-analysis/selection'
import { services } from '@/services'
import type { Container, MediaKind } from '@/types/media'

interface Props {
  value: Options
  onChange: (patch: Partial<Options>) => void
  kind: MediaKind
  container: Container
  defaultFilename: string
}

export function AdvancedOptions({ value, onChange, kind, container, defaultFilename }: Props) {
  const browse = async () => {
    const dir = await services.system.pickDirectory(value.outputDir)
    if (dir) onChange({ outputDir: dir })
  }
  const canEmbedSubs = container === 'mp4' || container === 'mkv' || container === 'webm'

  return (
    <details className="group rounded-xl border border-border bg-surface">
      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-medium text-heading [&::-webkit-details-marker]:hidden">
        Advanced options
        <ChevronDown className="size-4 text-muted transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="grid gap-4 border-t border-border px-4 py-4">
        <Field label="Save to">
          {(p) => (
            <div className="flex gap-2">
              <TextInput {...p} value={value.outputDir} readOnly className="flex-1 select-text" />
              <Button onClick={browse}>
                <FolderOpen aria-hidden />
                Browse
              </Button>
            </div>
          )}
        </Field>
        <Field label="File name" hint={`Leave empty to use “${defaultFilename}”. The extension is added automatically.`}>
          {(p) => <TextInput {...p} value={value.filename} onChange={(e) => onChange({ filename: e.target.value })} placeholder={defaultFilename} maxLength={200} />}
        </Field>

        {kind === 'video' && (
          <fieldset className="space-y-3">
            <legend className="mb-2 text-sm font-medium text-heading">Subtitles</legend>
            <Checkbox label="Download subtitles when available" checked={value.subtitles} onChange={(subtitles) => onChange({ subtitles })} />
            {value.subtitles && (
              <div className="grid gap-3 pl-6">
                <Field label="Languages" hint="Comma-separated codes, e.g. en, es. Use “all” for every language.">
                  {(p) => <TextInput {...p} value={value.subtitleLanguages} onChange={(e) => onChange({ subtitleLanguages: e.target.value })} />}
                </Field>
                <Checkbox label="Embed in the video file" checked={value.embedSubtitles && canEmbedSubs} disabled={!canEmbedSubs} onChange={(embedSubtitles) => onChange({ embedSubtitles })} />
              </div>
            )}
          </fieldset>
        )}

        <fieldset className="space-y-3">
          <legend className="mb-2 text-sm font-medium text-heading">Metadata</legend>
          <Checkbox label="Embed title, artist and description" checked={value.embedMetadata} onChange={(embedMetadata) => onChange({ embedMetadata })} />
          <Checkbox
            label={supportsThumbnailEmbed(container) ? 'Embed thumbnail as cover art' : `Embed thumbnail (not supported for ${container.toUpperCase()})`}
            checked={value.embedThumbnail && supportsThumbnailEmbed(container)}
            disabled={!supportsThumbnailEmbed(container)}
            onChange={(embedThumbnail) => onChange({ embedThumbnail })}
          />
        </fieldset>
      </div>
    </details>
  )
}
