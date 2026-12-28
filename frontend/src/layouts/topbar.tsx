import { useMutation } from '@tanstack/react-query'
import { Bell, FlaskConical, LogOut, Menu, Settings, UserRound } from 'lucide-react'
import { Dialog, DropdownMenu, Popover } from 'radix-ui'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Logo } from '@/components/logo'
import { Button } from '@/components/ui/button'
import { OrganizationSwitcher } from '@/features/organizations/organization-switcher'
import { useNow } from '@/hooks/use-now'
import { useAction, useNotifications } from '@/hooks/use-workspace'
import { CommandMenu } from '@/layouts/command-menu'
import { NavigationLinks } from '@/layouts/sidebar'
import { logout } from '@/services/auth'
import { markNotificationsRead, resetSampleData } from '@/services/workspace'
import { useSession } from '@/stores/session'
import { formatAgo } from '@/utils/format'

const popoverStyles = 'z-40 rounded-xl border border-line bg-surface shadow-2xl shadow-black/50'

export function Topbar() {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-canvas/85 px-4 backdrop-blur-md sm:gap-3 md:px-8">
      <MobileNavigation />
      <CommandMenu />
      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        <SampleNotice />
        <Notifications />
        <UserMenu />
      </div>
    </header>
  )
}

function MobileNavigation() {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <Dialog.Root open={isOpen} onOpenChange={setIsOpen}>
      <Dialog.Trigger asChild>
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation">
          <Menu aria-hidden />
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/65" />
        <Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] space-y-4 overflow-y-auto border-r border-line bg-surface p-4">
          <Dialog.Title className="px-1">
            <Logo />
          </Dialog.Title>
          <OrganizationSwitcher />
          <NavigationLinks onNavigate={() => setIsOpen(false)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function SampleNotice() {
  const reset = useAction(resetSampleData, 'Sample data was reset')
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <Button variant="outline" size="sm" className="max-sm:size-10 max-sm:px-0">
          <FlaskConical aria-hidden />
          <span className="max-sm:sr-only">Sample data</span>
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={8} className={`${popoverStyles} w-80 max-w-[calc(100vw-2rem)] p-4 text-sm`}>
          <p className="font-medium">You are exploring with sample data</p>
          <p className="mt-1.5 text-muted">
            Repositories, workflows and analytics are examples, and agents are simulated at 6 times normal speed. Your account, organizations and members are real.
          </p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => reset.mutate(undefined)}>
            Reset sample data
          </Button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

function Notifications() {
  const { data = [] } = useNotifications()
  const [isOpen, setIsOpen] = useState(false)
  const markRead = useAction(markNotificationsRead)
  const now = useNow()
  const unread = data.filter(({ isRead }) => !isRead).length

  return (
    <Popover.Root
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open)
        if (!open && unread) markRead.mutate(undefined)
      }}
    >
      <Popover.Trigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}>
          <Bell aria-hidden />
          {unread > 0 && <span className="absolute top-2 right-2 size-2 rounded-full bg-failed ring-2 ring-canvas" />}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={8} className={`${popoverStyles} w-88 max-w-[calc(100vw-2rem)] p-2`}>
          <h2 className="px-3 pt-2 pb-1 text-sm font-medium">Notifications</h2>
          {data.length === 0 && <p className="px-3 py-4 text-sm text-muted">Approvals and failures will show up here.</p>}
          <ul className="max-h-96 overflow-y-auto">
            {data.map(({ id, title, text, at, link, isRead }) => (
              <li key={id}>
                <Link to={link} onClick={() => setIsOpen(false)} className="flex gap-3 rounded-lg px-3 py-2.5 text-sm hover:bg-raised">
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

function UserMenu() {
  const user = useSession((state) => state.user)
  const signOut = useMutation({ mutationFn: logout, onError: (error) => toast.error(`You are still signed in. ${error.message}`) })

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger aria-label="Account menu" className="grid size-9 shrink-0 place-content-center rounded-full bg-action text-sm font-semibold text-white">
        {user?.name.charAt(0).toUpperCase()}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={8} className={`${popoverStyles} w-60 p-1.5`}>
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
