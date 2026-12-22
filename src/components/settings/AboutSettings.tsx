import { Logo } from '@/components/common/Logo'
import { APP_VERSION } from '@/config/app'
import { SettingsSection } from './SettingControls'

const ACKNOWLEDGEMENTS: ReadonlyArray<[string, string]> = [
  ['yt-dlp', 'Unlicense'],
  ['FFmpeg', 'LGPL 2.1+ / GPL'],
  ['Tauri', 'MIT / Apache-2.0'],
  ['React', 'MIT'],
  ['Zustand', 'MIT'],
  ['Lucide', 'ISC'],
  ['Tailwind CSS', 'MIT'],
  ['Inter', 'SIL OFL 1.1'],
  ['SQLite', 'Public domain'],
]

export function AboutSettings() {
  return (
    <SettingsSection id="settings-about" title="About">
      <div className="flex items-center gap-4">
        <Logo />
        <span className="text-sm text-muted">Version {APP_VERSION}</span>
      </div>
      <p className="text-sm">
        MediaFlow is open-source software released under the MIT License. Only download media you have the right to save; MediaFlow does not bypass DRM or access restrictions.
      </p>
      <div>
        <h3 className="mb-2 text-sm font-medium text-heading">Open-source acknowledgements</h3>
        <ul className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {ACKNOWLEDGEMENTS.map(([name, license]) => (
            <li key={name} className="flex justify-between gap-4 border-b border-border py-1.5">
              <span className="text-heading">{name}</span>
              <span className="text-muted">{license}</span>
            </li>
          ))}
        </ul>
      </div>
    </SettingsSection>
  )
}
