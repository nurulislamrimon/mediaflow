import { ArrowLeft, Download, FileQuestion, ListPlus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { Button } from '@/components/common/Button'
import { Card } from '@/components/common/Card'
import { EmptyState } from '@/components/common/EmptyState'
import { PageHeader } from '@/components/layout/PageHeader'
import { AdvancedOptions } from '@/components/media/AdvancedOptions'
import { FormatPicker } from '@/components/media/FormatPicker'
import { MediaSummary } from '@/components/media/MediaSummary'
import { ERROR_COPY } from '@/features/errors/errorCopy'
import { buildDownloadOptions } from '@/features/media-analysis/buildDownloadOptions'
import { buildRequest, resolveSelection, type AdvancedOptions as Advanced, type Selection } from '@/features/media-analysis/selection'
import { useAnalysisStore } from '@/stores/analysis.store'
import { useDownloadStore } from '@/stores/download.store'
import { usePreferencesStore } from '@/stores/preferences.store'
import { useUiStore } from '@/stores/ui.store'
import type { MediaInfo } from '@/types/media'
import type { Settings } from '@/types/settings'
import { toAppError } from '@/types/errors'

export function AnalyzePage() {
  const media = useAnalysisStore((s) => s.media)
  const settings = usePreferencesStore((s) => s.settings)
  if (!media) return <Navigate to="/" replace />
  if (!settings) return null
  return <Configurator media={media} settings={settings} />
}

function Configurator({ media, settings }: { media: MediaInfo; settings: Settings }) {
  const navigate = useNavigate()
  const create = useDownloadStore((s) => s.create)
  const toast = useUiStore((s) => s.toast)
  const options = useMemo(() => buildDownloadOptions(media), [media])

  const [wish, setWish] = useState<Partial<Selection>>({ kind: 'video', quality: settings.defaultVideoQuality, container: settings.defaultVideoContainer })
  const [advanced, setAdvanced] = useState<Advanced>({
    outputDir: settings.downloadDir,
    filename: '',
    subtitles: false,
    subtitleLanguages: 'en',
    embedSubtitles: true,
    embedMetadata: settings.embedMetadata,
    embedThumbnail: settings.embedThumbnail,
  })
  const [submitting, setSubmitting] = useState(false)
  const selected = resolveSelection(options, wish)

  const select = (next: Partial<Selection>) => {
    // Switching kind restores that kind's defaults from settings.
    if (next.kind && next.kind !== selected?.kind) {
      setWish(next.kind === 'video'
        ? { kind: 'video', quality: settings.defaultVideoQuality, container: settings.defaultVideoContainer }
        : { kind: 'audio', quality: settings.defaultAudioQuality, container: settings.defaultAudioContainer })
    } else setWish(next)
  }

  const cancel = () => navigate('/')

  const submit = async (priority: boolean) => {
    if (!selected) return
    setSubmitting(true)
    try {
      await create(buildRequest(media, selected, advanced), priority)
      toast('success', priority ? 'Download started.' : 'Added to the queue.')
      navigate('/downloads')
    } catch (e) {
      toast('error', toAppError(e).message)
      setSubmitting(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Choose format"
        description="Only formats this source actually provides are shown."
        actions={
          <Button variant="ghost" onClick={cancel}>
            <ArrowLeft aria-hidden />
            Back
          </Button>
        }
      />

      <div className="space-y-4">
        <Card className="p-5">
          <MediaSummary media={media} kind={selected?.kind ?? 'video'} />
        </Card>

        {!selected ? (
          <EmptyState icon={FileQuestion} title={ERROR_COPY.unsupported_format.title} description="The source didn’t report any downloadable video or audio streams." />
        ) : (
          <>
            <Card className="p-5">
              <FormatPicker options={options} selected={selected} onSelect={select} />
            </Card>
            <AdvancedOptions
              value={advanced}
              onChange={(patch) => setAdvanced((a) => ({ ...a, ...patch }))}
              kind={selected.kind}
              container={selected.container}
              defaultFilename={settings.filenameTemplate === '%(title)s' ? media.title : settings.filenameTemplate}
            />
          </>
        )}

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button onClick={cancel}>Cancel</Button>
          <Button onClick={() => submit(false)} disabled={!selected || submitting}>
            <ListPlus aria-hidden />
            Add to queue
          </Button>
          <Button variant="primary" onClick={() => submit(true)} disabled={!selected || submitting}>
            <Download aria-hidden />
            Download now
          </Button>
        </div>
      </div>
    </>
  )
}
