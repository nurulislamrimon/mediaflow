import { ArrowDownToLine } from 'lucide-react'
import { APP_NAME } from '@/config/app'

export function Logo({ showName = true }: { showName?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-white">
        <ArrowDownToLine className="size-4.5" strokeWidth={2.25} aria-hidden />
      </div>
      {showName && <span className="text-[15px] font-semibold tracking-tight text-heading">{APP_NAME}</span>}
    </div>
  )
}
