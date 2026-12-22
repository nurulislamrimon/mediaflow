import { Field, Select, Switch } from '@/components/common/Field'
import { Button } from '@/components/common/Button'
import { services } from '@/services'
import type { Settings } from '@/types/settings'
import { useSaveSetting } from '@/features/preferences/useSaveSetting'
import { SettingsSection } from './SettingControls'

export function GeneralSettings({ settings }: { settings: Settings }) {
  const save = useSaveSetting()
  return (
    <SettingsSection id="settings-general" title="General">
      <Field label="Theme">
        {(p) => (
          <Select {...p} value={settings.theme} onChange={(e) => save({ theme: e.target.value as Settings['theme'] })} className="w-48">
            <option value="system">Match system</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </Select>
        )}
      </Field>
      <Field label="Language" hint="More languages are planned.">
        {(p) => (
          <Select {...p} value={settings.language} onChange={() => undefined} className="w-48">
            <option value="en">English</option>
          </Select>
        )}
      </Field>
      <Switch label="Launch on startup" description="Start MediaFlow when you sign in." checked={settings.launchOnStartup} onChange={(launchOnStartup) => save({ launchOnStartup })} />
      <Field label="When closing the window" hint="Keeping it in the tray lets downloads continue in the background.">
        {(p) => (
          <Select {...p} value={settings.closeBehavior} onChange={(e) => save({ closeBehavior: e.target.value as Settings['closeBehavior'] })} className="w-64">
            <option value="tray">Keep running in the tray</option>
            <option value="quit">Quit MediaFlow</option>
          </Select>
        )}
      </Field>
      <Switch label="Notifications" description="Notify when a download completes, fails or is interrupted." checked={settings.notifications} onChange={(notifications) => save({ notifications })} />
      <Switch
        label="Detect links in clipboard"
        description="When the window is focused, MediaFlow checks the clipboard for a link and offers to use it. The clipboard is read locally and never sent anywhere."
        checked={settings.clipboardMonitoring}
        onChange={(clipboardMonitoring) => save({ clipboardMonitoring })}
      />
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-heading">Updates</p>
          <p className="mt-0.5 text-xs text-muted">New versions are published on GitHub Releases.</p>
        </div>
        <Button onClick={() => void services.system.openReleasesPage()}>Check for updates</Button>
      </div>
    </SettingsSection>
  )
}
