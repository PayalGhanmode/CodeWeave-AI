import { useMutation } from '@tanstack/react-query'
import { Bell, BookOpen, LogOut, Settings, UserRound } from 'lucide-react'
import { DropdownMenu, Popover } from 'radix-ui'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useNow } from '@/hooks/use-now'
import { useMarkNotificationsRead, useNotifications } from '@/hooks/use-workspace'
import { logout } from '@/services/auth'
import { useSession } from '@/stores/session'
import { useWorkspace } from '@/stores/workspace'
import { formatAgo } from '@/utils/format'

const popoverStyles = 'z-40 rounded-xl border border-line bg-surface shadow-2xl shadow-black/50'

export function Notifications() {
  const { data = [] } = useNotifications()
  const [isOpen, setIsOpen] = useState(false)
  const markRead = useMarkNotificationsRead()
  const selectOrganization = useWorkspace((state) => state.select)
  const now = useNow()
  const unread = data.filter(({ isRead }) => !isRead).length

  return (
    <Popover.Root
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open)
        if (!open && unread) markRead.mutate()
      }}
    >
      <Popover.Trigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}>
          <Bell aria-hidden />
          {unread > 0 && <span className="absolute top-2 right-2 size-2 rounded-full bg-failed ring-2 ring-canvas" />}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" collisionPadding={12} sideOffset={8} className={`${popoverStyles} w-88 max-w-[calc(100vw-2rem)] p-2`}>
          <h2 className="px-3 pt-2 pb-1 text-sm font-medium">Notifications</h2>
          {data.length === 0 && <p className="px-3 py-4 text-sm text-muted">You will see here what your teammates do.</p>}
          <ul className="max-h-96 overflow-y-auto">
            {data.map(({ id, organizationId, title, text, at, link, isRead }) => (
              <li key={id}>
                <Link to={link} onClick={() => {
                    selectOrganization(organizationId)
                    setIsOpen(false)
                    if (unread) markRead.mutate()
                  }}
                  className="flex gap-3 rounded-lg px-3 py-2.5 text-sm hover:bg-raised">
                  <span className={`mt-1.5 size-2 shrink-0 rounded-full ${isRead ? 'bg-line' : 'bg-violet'}`}>
                    <span className="sr-only">{isRead ? 'Read' : 'Unread'}</span>
                  </span>
                  <span className="min-w-0">
                    <span className="block font-medium">{title}</span>
                    <span className="block text-muted">{text}</span>
                    <span className="mt-0.5 block text-xs text-muted">{formatAgo(at, now)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

const itemStyles = 'flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm outline-none data-highlighted:bg-raised [&_svg]:size-4 [&_svg]:text-muted'

export function UserMenu() {
  const user = useSession((state) => state.user)
  const signOut = useMutation({ mutationFn: logout, onError: (error) => toast.error(`You are still signed in. ${error.message}`) })

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger aria-label="Account menu" className="grid size-9 shrink-0 place-content-center rounded-full bg-violet/25 text-sm font-semibold text-thread transition-colors hover:bg-violet/40">
        {user?.name.charAt(0).toUpperCase()}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" collisionPadding={12} sideOffset={8} className={`${popoverStyles} w-60 p-1.5`}>
          <div className="px-3 py-2 text-sm">
            <p className="truncate font-medium">{user?.name}</p>
            <p className="truncate text-muted">{user?.email}</p>
          </div>
          <DropdownMenu.Separator className="my-1 h-px bg-line" />
          <DropdownMenu.Item asChild className={itemStyles}>
            <Link to="/app/settings/profile">
              <UserRound aria-hidden />
              Profile
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item asChild className={itemStyles}>
            <Link to="/app/settings/models">
              <Settings aria-hidden />
              Settings
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item asChild className={itemStyles}>
            <Link to="/app/guide">
              <BookOpen aria-hidden />
              Guide
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Separator className="my-1 h-px bg-line" />
          <DropdownMenu.Item className={itemStyles} disabled={signOut.isPending} onSelect={() => signOut.mutate()}>
            <LogOut aria-hidden />
            Sign out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
