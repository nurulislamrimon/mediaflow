import { Film, Music } from 'lucide-react'
import { useState } from 'react'
import type { MediaKind } from '@/types/media'
import { cn } from '@/utils/cn'

interface ThumbnailProps {
  src: string | null
  kind: MediaKind
  className?: string
}

/** Lazy-loaded remote thumbnail with an icon fallback for missing or broken images. */
export function Thumbnail({ src, kind, className }: ThumbnailProps) {
  const [failed, setFailed] = useState(false)
  const Icon = kind === 'audio' ? Music : Film
  return (
    <div className={cn('relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-hover text-muted', className)}>
      {src && !failed ? (
        <img src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} className="size-full object-cover" />
      ) : (
        <Icon className="size-5" aria-hidden />
      )}
    </div>
  )
}
