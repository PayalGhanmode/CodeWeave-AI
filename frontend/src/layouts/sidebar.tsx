import { PanelLeft } from 'lucide-react'
import { motion } from 'motion/react'
import { useId, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router'
import { Logo } from '@/components/logo'
import { Button, ButtonLink } from '@/components/ui/button'
import { toneStyle } from '@/components/ui/icon-tile'
import { ProgressRing } from '@/components/ui/progress-ring'
import { useGettingStarted } from '@/hooks/use-getting-started'
import { useWorkflows } from '@/hooks/use-workspace'
import { NAVIGATION, NEW_TASK, type NavigationItem } from '@/layouts/navigation'
import { useUi } from '@/stores/ui'
import { cn } from '@/utils/cn'

interface NavigationProps {
  isCollapsed?: boolean
  onNavigate?: () => void
}

export function NavigationLinks({ isCollapsed = false, onNavigate }: NavigationProps) {
  const pillId = useId()
  const { data = [] } = useWorkflows()
  const pending = data.filter(({ status }) => status === 'awaiting_approval').length
  const active = data.filter(({ status }) => status === 'running' || status === 'queued').length

  return (
    <nav aria-label="Main" className="space-y-5">
      <ButtonLink className={cn('w-full', isCollapsed && 'px-0')}>
        <Link to={NEW_TASK.to} data-tour="new-task" onClick={onNavigate} title={isCollapsed ? NEW_TASK.label : undefined}>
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
                <NavigationLink item={item} pillId={pillId} isCollapsed={isCollapsed} onNavigate={onNavigate}>
                  {item.to === '/app/approvals' && pending > 0 && (
                    <span className={cn('relative rounded-md bg-waiting/15 px-1.5 text-xs leading-5 font-semibold text-waiting', isCollapsed && 'absolute -top-1 -right-1')}>
                      {pending}
                      <span className="sr-only"> waiting for you</span>
                    </span>
                  )}
                  {item.to === '/app/workflows' && active > 0 && !isCollapsed && (
                    <span className="relative flex items-center gap-1.5 text-xs text-muted">
                      <span className="size-1.5 rounded-full bg-violet" />
                      {active}
                      <span className="sr-only"> active</span>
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

function NavigationLink({ item, pillId, isCollapsed, onNavigate, children }: NavigationProps & { item: NavigationItem; pillId: string; children: ReactNode }) {
  const { to, label, icon: Icon, tone, isExact, tour } = item
  return (
    <NavLink
      to={to}
      end={isExact}
      data-tour={tour}
      onClick={onNavigate}
      title={isCollapsed ? label : undefined}
      className={({ isActive }) =>
        cn(
          'group relative flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors max-lg:h-11',
          isActive ? 'font-medium text-ink' : 'text-muted hover:text-ink',
          isCollapsed && 'justify-center px-0',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive ? (
            <motion.span layoutId={pillId} aria-hidden style={toneStyle(tone)} className="tint absolute inset-0 rounded-lg" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />
          ) : (
            <span aria-hidden className="absolute inset-0 rounded-lg bg-raised/60 opacity-0 transition-opacity group-hover:opacity-100" />
          )}
          <Icon className="relative size-4.5 shrink-0 transition-transform group-hover:scale-110" style={{ color: tone }} aria-hidden />
          <span className={cn('relative grow', isCollapsed && 'sr-only')}>{label}</span>
          {children}
        </>
      )}
    </NavLink>
  )
}

/** Shown until the first steps are done. */
export function GettingStartedLink({ isCollapsed = false, onNavigate }: NavigationProps) {
  const { steps, done, isReady } = useGettingStarted()
  if (!isReady || done === steps.length) return null
  const next = steps.find(({ isDone }) => !isDone)
  return (
    <Link
      to="/app/guide"
      onClick={onNavigate}
      aria-label={`Getting started, ${done} of ${steps.length} done`}
      className={cn('flex items-center gap-3 rounded-xl border border-line bg-surface text-sm transition-colors hover:border-violet/50', isCollapsed ? 'justify-center border-transparent bg-transparent py-1' : 'p-3')}
    >
      <ProgressRing value={done / steps.length}>{done}</ProgressRing>
      {!isCollapsed && (
        <span className="min-w-0">
          <span className="block font-medium">Getting started</span>
          <span className="block truncate text-xs text-muted">Next: {next?.title}</span>
        </span>
      )}
    </Link>
  )
}

export function Sidebar() {
  const isCollapsed = useUi((state) => state.isSidebarCollapsed)
  const toggle = useUi((state) => state.toggleSidebar)

  return (
    <aside className={cn('flex h-dvh shrink-0 flex-col gap-4 overflow-x-hidden overflow-y-auto p-3 transition-[width] duration-200', isCollapsed ? 'w-15' : 'w-60')}>
      <div className={cn('flex items-center justify-between', isCollapsed ? 'flex-col gap-2' : 'h-8 pl-1.5')}>
        <Link to="/app" className="rounded-lg">
          <Logo isMark={isCollapsed} />
        </Link>
        <Button variant="ghost" size="icon" aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={toggle}>
          <PanelLeft aria-hidden />
        </Button>
      </div>
      <NavigationLinks isCollapsed={isCollapsed} />
      <div className="mt-auto">
        <GettingStartedLink isCollapsed={isCollapsed} />
      </div>
    </aside>
  )
}
