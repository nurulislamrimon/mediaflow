import { FolderOpen, LoaderCircle, RefreshCw } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/common/Button'
import { services, type AppDirectory } from '@/services'
import { useEngineStore } from '@/stores/engine.store'
import { usePreferencesStore } from '@/stores/preferences.store'
import { useUiStore } from '@/stores/ui.store'
import { toAppError } from '@/types/errors'
import { formatBytes } from '@/utils/format'
import { SettingsSection } from './SettingControls'

function InfoRow({ label, value, action }: { label: string; value: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-heading">{label}</p>
        <p className="mt-0.5 truncate text-xs text-muted select-text">{value}</p>
      </div>
      {action}
    </div>
  )
}

export function AdvancedSettings() {
  const { status, updating, update } = useEngineStore()
  const reset = usePreferencesStore((s) => s.reset)
  const { confirm, toast } = useUiStore.getState()
  const native = status.mode === 'native'

  const guard = async (fn: () => Promise<void>) => {
    try {
      await fn()
    } catch (e) {
      toast('error', toAppError(e).message)
    }
  }

  const openDir = (dir: AppDirectory) => (
    <Button size="sm" onClick={() => guard(() => services.system.openDirectory(dir))} disabled={!native}>
      <FolderOpen aria-hidden />
      Open
    </Button>
  )

  return (
    <SettingsSection id="settings-advanced" title="Advanced">
      <InfoRow
        label="Download engine (yt-dlp)"
        value={status.ytDlpVersion ? `Version ${status.ytDlpVersion}` : (status.error ?? status.label)}
        action={
          <Button size="sm" disabled={!native || updating} onClick={() => guard(async () => {
            await update()
            toast('success', 'yt-dlp is up to date.')
          })}>
            {updating ? <LoaderCircle className="animate-spin" aria-hidden /> : <RefreshCw aria-hidden />}
            {updating ? 'Updating…' : 'Update'}
          </Button>
        }
      />
      <InfoRow label="FFmpeg" value={status.ffmpegVersion ? `Version ${status.ffmpegVersion}` : 'Not detected'} />
      <InfoRow label="Temporary files" value={status.tempDir ?? '—'} action={openDir('temp')} />
      <InfoRow label="Logs" value={status.logsDir ?? '—'} action={openDir('logs')} />
      <InfoRow
        label="Clear cache"
        value="Removes leftover partial files from cancelled or failed downloads."
        action={
          <Button size="sm" disabled={!native} onClick={() => guard(async () => {
            const freed = await services.system.clearCache()
            toast('success', `Freed ${formatBytes(freed)}.`)
          })}>
            Clear
          </Button>
        }
      />
      <InfoRow
        label="Restore defaults"
        value="Resets every setting. Your downloads and history are kept."
        action={
          <Button size="sm" variant="danger" onClick={async () => {
            const { confirmed } = await confirm({ title: 'Restore default settings?', message: 'All settings go back to their defaults. Downloads and history are not affected.', confirmLabel: 'Restore defaults', destructive: true })
            if (confirmed) await guard(async () => {
              await reset()
              toast('success', 'Settings restored to defaults.')
            })
          }}>
            Restore
          </Button>
        }
      />
    </SettingsSection>
  )
}
