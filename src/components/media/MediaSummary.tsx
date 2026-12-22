import { Clock, Globe, User } from 'lucide-react'
import { Thumbnail } from '@/components/common/Thumbnail'
import type { MediaInfo } from '@/types/media'
import { formatDuration } from '@/utils/format'

export function MediaSummary({ media, kind }: { media: MediaInfo; kind: 'video' | 'audio' }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row">
      <Thumbnail src={media.thumbnail} kind={kind} className="aspect-video w-full sm:w-56" />
      <div className="min-w-0 space-y-2">
        <h2 className="text-lg leading-snug font-semibold text-heading">{media.title}</h2>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
          <li className="flex items-center gap-1.5">
            <Globe className="size-3.5" aria-hidden />
            {media.sourceName}
          </li>
          {media.creator && (
            <li className="flex items-center gap-1.5">
              <User className="size-3.5" aria-hidden />
              {media.creator}
            </li>
          )}
          {media.duration != null && (
            <li className="flex items-center gap-1.5">
              <Clock className="size-3.5" aria-hidden />
              {formatDuration(media.duration)}
            </li>
          )}
        </ul>
        <p className="truncate text-xs text-muted/80 select-text" title={media.sourceUrl}>
          {media.sourceUrl}
        </p>
      </div>
    </div>
  )
}
