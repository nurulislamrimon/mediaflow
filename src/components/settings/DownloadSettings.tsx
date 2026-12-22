import { FolderOpen } from 'lucide-react'
import { Button } from '@/components/common/Button'
import { Field, Select, Switch, TextInput } from '@/components/common/Field'
import { services } from '@/services'
import type { Settings } from '@/types/settings'
import { qualityLabel } from '@/utils/labels'
import { useSaveSetting } from '@/features/preferences/useSaveSetting'
import { DraftField, SettingsSection } from './SettingControls'

export function DownloadSettings({ settings }: { settings: Settings }) {
  const save = useSaveSetting()
  const browse = async () => {
    const dir = await services.system.pickDirectory(settings.downloadDir)
    if (dir) await save({ downloadDir: dir })
  }

  return (
    <SettingsSection id="settings-downloads" title="Downloads">
      <Field label="Download folder">
        {(p) => (
          <div className="flex gap-2">
            <TextInput {...p} value={settings.downloadDir} readOnly className="flex-1 select-text" />
            <Button onClick={browse}>
              <FolderOpen aria-hidden />
              Change
            </Button>
          </div>
        )}
      </Field>
      <DraftField settings={settings} name="maxConcurrentDownloads" type="number" label="Simultaneous downloads" hint="1–10. Others wait in the queue." />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Default video quality">
          {(p) => (
            <Select {...p} value={settings.defaultVideoQuality} onChange={(e) => save({ defaultVideoQuality: e.target.value as Settings['defaultVideoQuality'] })}>
              {(['best', '1080p', '720p', '480p', '360p'] as const).map((q) => (
                <option key={q} value={q}>
                  {qualityLabel(q)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Default video format">
          {(p) => (
            <Select {...p} value={settings.defaultVideoContainer} onChange={(e) => save({ defaultVideoContainer: e.target.value as Settings['defaultVideoContainer'] })}>
              <option value="mp4">MP4</option>
              <option value="mkv">MKV</option>
              <option value="webm">WebM</option>
            </Select>
          )}
        </Field>
        <Field label="Default audio quality">
          {(p) => (
            <Select {...p} value={settings.defaultAudioQuality} onChange={(e) => save({ defaultAudioQuality: e.target.value as Settings['defaultAudioQuality'] })}>
              {(['best', '320k', '192k', '128k'] as const).map((q) => (
                <option key={q} value={q}>
                  {qualityLabel(q)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Default audio format">
          {(p) => (
            <Select {...p} value={settings.defaultAudioContainer} onChange={(e) => save({ defaultAudioContainer: e.target.value as Settings['defaultAudioContainer'] })}>
              <option value="mp3">MP3</option>
              <option value="m4a">M4A</option>
              <option value="wav">WAV</option>
            </Select>
          )}
        </Field>
      </div>
      <p className="-mt-2 text-xs text-muted">Defaults apply when the source offers them; otherwise the closest available option is preselected.</p>
      <DraftField
        settings={settings}
        name="filenameTemplate"
        label="File name template"
        hint="yt-dlp template fields, e.g. %(title)s, %(uploader)s, %(upload_date)s. The extension is added automatically."
      />
      <Field label="If a file with the same name exists">
        {(p) => (
          <Select {...p} value={settings.overwrite} onChange={(e) => save({ overwrite: e.target.value as Settings['overwrite'] })} className="w-64">
            <option value="skip">Keep the existing file</option>
            <option value="overwrite">Overwrite it</option>
          </Select>
        )}
      </Field>
      <Switch label="Embed metadata by default" checked={settings.embedMetadata} onChange={(embedMetadata) => save({ embedMetadata })} />
      <Switch label="Embed thumbnail by default" description="Adds cover art to MP4, MKV, M4A and MP3 files." checked={settings.embedThumbnail} onChange={(embedThumbnail) => save({ embedThumbnail })} />
    </SettingsSection>
  )
}
