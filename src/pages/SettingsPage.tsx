import { LoaderCircle } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { AboutSettings } from '@/components/settings/AboutSettings'
import { AdvancedSettings } from '@/components/settings/AdvancedSettings'
import { DownloadSettings } from '@/components/settings/DownloadSettings'
import { GeneralSettings } from '@/components/settings/GeneralSettings'
import { NetworkSettings } from '@/components/settings/NetworkSettings'
import { usePreferencesStore } from '@/stores/preferences.store'

export function SettingsPage() {
  const settings = usePreferencesStore((s) => s.settings)
  const resetCount = usePreferencesStore((s) => s.resetCount)
  return (
    <>
      <PageHeader title="Settings" description="Changes are saved automatically." />
      {!settings ? (
        <LoaderCircle className="mx-auto size-5 animate-spin text-muted" aria-label="Loading settings" />
      ) : (
        // Keyed by reset count so draft fields re-read values after "Restore defaults".
        <div className="space-y-4" key={resetCount}>
          <GeneralSettings settings={settings} />
          <DownloadSettings settings={settings} />
          <NetworkSettings settings={settings} />
          <AdvancedSettings />
          <AboutSettings />
        </div>
      )}
    </>
  )
}
