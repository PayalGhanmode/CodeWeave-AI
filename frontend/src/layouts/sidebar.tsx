import { PanelLeft, Search } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router'
import { Logo } from '@/components/logo'
import { Button, ButtonLink } from '@/components/ui/button'
import { OrganizationSwitcher } from '@/features/organizations/organization-switcher'
import { useWorkflows } from '@/hooks/use-workspace'
import { Notifications, SampleNotice, UserMenu } from '@/layouts/account'
import { NAVIGATION, NEW_TASK, type NavigationItem } from '@/layouts/navigation'
import { useUi } from '@/stores/ui'
import { cn } from '@/utils/cn'

interface NavigationProps {
  isCollapsed?: boolean
  onNavigate?: () => void
}

export function NavigationLinks({ isCollapsed = false, onNavigate }: NavigationProps) {
  const { data = [] } = useWorkflows()
  const pending = data.filter(({ status }) => status === 'awaiting_approval').length
  const running = data.filter(({ status }) => status === 'running').length

  return (
    <nav aria-label="Main" className="space-y-5">
      <ButtonLink className={cn('w-full', isCollapsed && 'px-0')}>
        <Link to={NEW_TASK.to} onClick={onNavigate} title={isCollapsed ? NEW_TASK.label : undefined}>
          <NEW_TASK.icon aria-hidden />
          <span className={isCollapsed ? 'sr-only' : undefined}>{NEW_TASK.label}</span>
        </Link>
      </ButtonLink>
      {NAVIGATION.map(({ title, items }) => (
        <div key={title}>
          {title && !isCollapsed && <p className="mb-1 px-2.5 text-xs text-muted">{title}</p>}
          <ul className="space-y-0.5">
            {items.map((item) => (
              <li key={item.to}>
                <NavigationLink item={item} isCollapsed={isCollapsed} onNavigate={onNavigate}>
                  {item.to === '/app/approvals' && pending > 0 && (
                    <span className={cn('rounded-md bg-waiting/15 px-1.5 text-xs leading-5 font-semibold text-waiting', isCollapsed && 'absolute -top-1 -right-1')}>
                      {pending}
                      <span className="sr-only"> waiting for you</span>
                    </span>
                  )}
                  {item.to === '/app/workflows' && running > 0 && !isCollapsed && (
                    <span className="flex items-center gap-1.5 text-xs text-muted">
                      <span className="size-1.5 animate-halo rounded-full bg-violet" />
                      {running}
                      <span className="sr-only"> running</span>
                    </span>
                  )}
                </NavigationLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

function NavigationLink({ item, isCollapsed, onNavigate, children }: NavigationProps & { item: NavigationItem; children: ReactNode }) {
  const { to, label, icon: Icon, isExact } = item
  return (
    <NavLink
      to={to}
      end={isExact}
      onClick={onNavigate}
      title={isCollapsed ? label : undefined}
      className={({ isActive }) =>
        cn(
          'relative flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors max-lg:h-11',
          isActive ? 'bg-raised font-medium text-ink' : 'text-muted hover:bg-raised/60 hover:text-ink',
          isCollapsed && 'h-9 justify-center px-0',
        )
      }
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className={cn('grow', isCollapsed && 'sr-only')}>{label}</span>
      {children}
    </NavLink>
  )
}

export function Sidebar() {
  const isCollapsed = useUi((state) => state.isSidebarCollapsed)
  const toggle = useUi((state) => state.toggleSidebar)
  const openSearch = useUi((state) => state.setSearchOpen)

  return (
    <aside className={cn('flex h-dvh shrink-0 flex-col gap-3 overflow-y-auto p-3 transition-[width] duration-200', isCollapsed ? 'w-15' : 'w-60')}>
      <div className={cn('flex items-center justify-between', isCollapsed ? 'flex-col gap-2' : 'h-9 pl-1.5')}>
        <Logo isMark={isCollapsed} />
        <Button variant="ghost" size="icon" aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={toggle}>
          <PanelLeft aria-hidden />
        </Button>
      </div>
      {!isCollapsed && <OrganizationSwitcher />}
      <div className={cn('flex items-center gap-1', isCollapsed && 'flex-col')}>
        <Button variant="ghost" className={cn('text-muted', isCollapsed ? 'w-9 px-0' : 'grow justify-start px-2.5')} onClick={() => openSearch(true)}>
          <Search aria-hidden />
          <span className={cn('grow text-left', isCollapsed && 'sr-only')}>Search</span>
          {!isCollapsed && <kbd className="font-sans text-xs">Ctrl K</kbd>}
        </Button>
        <Notifications />
      </div>
      <NavigationLinks isCollapsed={isCollapsed} />
      <div className="mt-auto space-y-1">
        <SampleNotice isCompact={isCollapsed} />
        <UserMenu isCompact={isCollapsed} />
      </div>
    </aside>
  )
}
