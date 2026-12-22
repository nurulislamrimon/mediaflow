import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { NavLink } from 'react-router'
import { Logo } from '@/components/common/Logo'
import { APP_VERSION } from '@/config/app'
import { useEngineStore } from '@/stores/engine.store'
import { useTaskCounts } from '@/stores/download.store'
import { useUiStore } from '@/stores/ui.store'
import type { EngineState } from '@/types/engine'
import { cn } from '@/utils/cn'
import { NAV_ITEMS } from './navigation'

const statusDot: Record<EngineState, string> = {
  checking: 'bg-border-strong',
  ready: 'bg-success',
  unavailable: 'bg-danger',
}

export function Sidebar() {
  const collapsed = useUiStore((s) => s.sidebarCollapsed)
  const toggleSidebar = useUiStore((s) => s.toggleSidebar)
  const engine = useEngineStore((s) => s.status)
  const { active } = useTaskCounts()
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose

  return (
    <aside
      className={cn(
        'flex shrink-0 flex-col border-r border-border bg-surface transition-[width] duration-150',
        collapsed ? 'w-16' : 'w-60',
      )}
    >
      <div className={cn('flex h-14 items-center', collapsed ? 'justify-center' : 'justify-between pr-2 pl-4')}>
        {!collapsed && <Logo />}
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="flex size-8 items-center justify-center rounded-lg text-muted hover:bg-surface-hover hover:text-heading"
        >
          <ToggleIcon className="size-4" aria-hidden />
        </button>
      </div>

      <nav aria-label="Main" className="flex-1 px-3 pt-2">
        <ul className="space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={to === '/'}
                title={collapsed ? label : undefined}
                aria-label={collapsed ? label : undefined}
                className={({ isActive }) =>
                  cn(
                    'relative flex h-9 items-center gap-3 rounded-lg text-sm font-medium transition-colors',
                    collapsed ? 'justify-center' : 'px-3',
                    isActive
                      ? 'bg-primary-soft text-primary-strong dark:text-primary'
                      : 'text-muted hover:bg-surface-hover hover:text-heading',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && <span className="absolute inset-y-2 -left-3 w-0.5 rounded-r bg-primary" aria-hidden />}
                    <Icon className="size-4 shrink-0" aria-hidden />
                    {!collapsed && <span className="truncate">{label}</span>}
                    {to === '/downloads' && active > 0 && (
                      <span className={cn('rounded-full bg-primary-strong text-[10px] font-semibold text-white tabular-nums', collapsed ? 'absolute top-1 right-1 size-4 text-center leading-4' : 'ml-auto px-1.5')} aria-label={`${active} active`}>
                        {active}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className={cn('border-t border-border py-3', collapsed ? 'px-3' : 'px-4')}>
        <div
          className={cn('flex items-center gap-2 text-xs text-muted', collapsed && 'justify-center')}
          role="status"
          title={collapsed ? engine.label : undefined}
        >
          <span className={cn('size-2 shrink-0 rounded-full', statusDot[engine.state])} aria-hidden />
          <span className={cn('truncate', collapsed && 'sr-only')}>{engine.label}</span>
        </div>
        {!collapsed && <p className="mt-1.5 text-xs text-muted/80">Version {APP_VERSION}</p>}
      </div>
    </aside>
  )
}
