import type { Settings } from '@/types/settings'
import { DraftField, SettingsSection } from './SettingControls'

export function NetworkSettings({ settings }: { settings: Settings }) {
  return (
    <SettingsSection id="settings-network" title="Network">
      <DraftField settings={settings} name="speedLimitKbps" type="number" label="Speed limit per download" suffix="KB/s" hint="0 means unlimited." />
      <DraftField settings={settings} name="connectionTimeoutSecs" type="number" label="Connection timeout" suffix="seconds" />
      <div className="grid gap-5 sm:grid-cols-2">
        <DraftField settings={settings} name="retryAttempts" type="number" label="Retry attempts" />
        <DraftField settings={settings} name="retryDelaySecs" type="number" label="Delay between retries" suffix="seconds" />
      </div>
      <DraftField settings={settings} name="proxy" label="Proxy" placeholder="socks5://127.0.0.1:1080" hint="Leave empty to connect directly. Supports http, https and socks5." />
    </SettingsSection>
  )
}
