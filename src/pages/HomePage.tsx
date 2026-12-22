import { ArrowRight, CircleCheck, Download, Inbox, ListOrdered, type LucideIcon } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { Card } from '@/components/common/Card'
import { EmptyState } from '@/components/common/EmptyState'
import { DownloadRow } from '@/components/download/DownloadRow'
import { PageHeader } from '@/components/layout/PageHeader'
import { UrlForm } from '@/components/media/UrlForm'
import { useDownloadStore, useTaskCounts } from '@/stores/download.store'
import { useMemo } from 'react'

function Stat({ label, value, icon: Icon, to }: { label: string; value: number; icon: LucideIcon; to: string }) {
  return (
    <Link to={to} className="group rounded-xl border border-border bg-surface p-4 shadow-card transition-colors hover:border-border-strong">
      <div className="flex items-center justify-between text-muted">
        <span className="text-sm">{label}</span>
        <Icon className="size-4" aria-hidden />
      </div>
      <p className="mt-2 text-2xl font-semibold text-heading tabular-nums">{value}</p>
    </Link>
  )
}

const RECENT_LIMIT = 5

export function HomePage() {
  const navigate = useNavigate()
  const counts = useTaskCounts()
  const tasks = useDownloadStore((s) => s.tasks)
  const recent = useMemo(() => Object.values(tasks).sort((a, b) => b.createdAt - a.createdAt).slice(0, RECENT_LIMIT), [tasks])

  return (
    <>
      <PageHeader title="Welcome back" description="Paste a link to analyze it, then choose the quality and format you want." />

      <Card className="p-5">
        <UrlForm onAnalyzed={() => navigate('/analyze')} autoFocus />
      </Card>

      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Active" value={counts.active} icon={Download} to="/downloads?tab=active" />
        <Stat label="Queued" value={counts.queued} icon={ListOrdered} to="/downloads?tab=queued" />
        <Stat label="Completed" value={counts.completed} icon={CircleCheck} to="/downloads?tab=completed" />
      </div>

      <section className="mt-8" aria-labelledby="recent-heading">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="recent-heading" className="text-base font-semibold text-heading">
            Recent downloads
          </h2>
          {recent.length > 0 && (
            <Link to="/downloads" className="flex items-center gap-1 text-sm font-medium text-primary-strong hover:underline dark:text-primary">
              View all <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          )}
        </div>
        {recent.length === 0 ? (
          <EmptyState icon={Inbox} title="No downloads yet" description="Downloads you start will show up here." />
        ) : (
          <Card>
            <ul className="divide-y divide-border">
              {recent.map((t) => (
                <DownloadRow key={t.id} task={t} />
              ))}
            </ul>
          </Card>
        )}
      </section>
    </>
  )
}
