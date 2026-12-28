import { Bot, Cpu, Plug, UserRound, UsersRound } from 'lucide-react'
import { NavLink, Outlet } from 'react-router'
import { cn } from '@/utils/cn'

const SECTIONS = [
  { to: '/app/settings/profile', label: 'Profile', icon: UserRound },
  { to: '/app/settings/members', label: 'Organization', icon: UsersRound },
  { to: '/app/settings/models', label: 'AI models', icon: Cpu },
  { to: '/app/settings/agents', label: 'Agents', icon: Bot },
  { to: '/app/settings/mcp', label: 'MCP servers', icon: Plug },
]

export function SettingsLayout() {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-10">
      <nav aria-label="Settings" className="flex gap-1 overflow-x-auto overflow-y-hidden max-lg:border-b max-lg:border-line max-lg:pb-3 lg:sticky lg:top-7 lg:flex-col">
        {SECTIONS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn('flex h-10 shrink-0 items-center gap-2.5 rounded-lg px-3 text-sm transition-colors', isActive ? 'bg-raised font-medium text-ink' : 'text-muted hover:bg-raised/60 hover:text-ink')
            }
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="max-w-4xl min-w-0">
        <Outlet />
      </div>
    </div>
  )
}
