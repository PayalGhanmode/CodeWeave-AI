import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { NavLink } from 'react-router'
import { Logo } from '@/components/logo'
import { Button } from '@/components/ui/button'
import { OrganizationSwitcher } from '@/features/organizations/organization-switcher'
import { useWorkflows } from '@/hooks/use-workspace'
import { NAVIGATION } from '@/layouts/navigation'
import { useUi } from '@/stores/ui'
import { cn } from '@/utils/cn'

export function NavigationLinks({ isCollapsed = false, onNavigate }: { isCollapsed?: boolean; onNavigate?: () => void }) {
  const { data = [] } = useWorkflows()
  const pending = data.filter(({ status }) => status === 'awaiting_approval').length

  return (
    <nav aria-label="Main" className="space-y-1">
      {NAVIGATION.map(({ to, label, icon: Icon, isExact }) => {
        const count = to === '/app/approvals' ? pending : 0
        return (
          <NavLink
            key={to}
            to={to}
            end={isExact}
            onClick={onNavigate}
            title={isCollapsed ? label : undefined}
            className={({ isActive }) =>
              cn(
                'relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors',
                isActive ? 'bg-violet/20 font-medium text-ink ring-1 ring-violet/40 ring-inset' : 'text-muted hover:bg-raised/70 hover:text-ink',
                isCollapsed && 'justify-center px-0',
              )
            }
          >
            <Icon className="size-[1.125rem] shrink-0" aria-hidden />
            <span className={cn('grow', isCollapsed && 'sr-only')}>{label}</span>
            {count > 0 && (
              <span
                className={cn(
                  'grid h-5 min-w-5 place-content-center rounded-full bg-waiting px-1.5 text-xs font-semibold text-canvas',
                  isCollapsed && 'absolute top-0.5 right-0.5 h-4 min-w-4 px-1 text-[0.65rem]',
                )}
              >
                {count}
                <span className="sr-only"> waiting for you</span>
              </span>
            )}
          </NavLink>
        )
      })}
    </nav>
  )
}

export function Sidebar() {
  const isCollapsed = useUi((state) => state.isSidebarCollapsed)
  const toggle = useUi((state) => state.toggleSidebar)
  const Icon = isCollapsed ? PanelLeftOpen : PanelLeftClose

  return (
    <aside className={cn('sticky top-0 flex h-dvh shrink-0 flex-col gap-4 overflow-y-auto border-r border-line bg-surface/60 p-3 transition-[width] duration-200 max-lg:hidden', isCollapsed ? 'w-17' : 'w-60')}>
      <div className={cn('flex h-10 items-center px-2', isCollapsed && 'justify-center px-0')}>
        <Logo isMark={isCollapsed} />
      </div>
      {!isCollapsed && <OrganizationSwitcher />}
      <NavigationLinks isCollapsed={isCollapsed} />
      <Button variant="ghost" className={cn('mt-auto', isCollapsed ? 'px-0' : 'justify-start px-3')} aria-label={isCollapsed ? 'Expand sidebar' : undefined} onClick={toggle}>
        <Icon aria-hidden />
        {!isCollapsed && 'Collapse'}
      </Button>
    </aside>
  )
}
