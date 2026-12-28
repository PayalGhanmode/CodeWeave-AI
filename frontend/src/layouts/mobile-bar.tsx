import { Menu, Search } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { useState } from 'react'
import { Link } from 'react-router'
import { Logo } from '@/components/logo'
import { Button } from '@/components/ui/button'
import { OrganizationSwitcher } from '@/features/organizations/organization-switcher'
import { Notifications, UserMenu } from '@/layouts/account'
import { GettingStartedLink, NavigationLinks } from '@/layouts/sidebar'
import { useUi } from '@/stores/ui'

export function MobileBar() {
  const [isOpen, setIsOpen] = useState(false)
  const openSearch = useUi((state) => state.setSearchOpen)
  return (
    <header className="flex h-14 shrink-0 items-center gap-1 border-b border-line bg-canvas px-3">
      <Dialog.Root open={isOpen} onOpenChange={setIsOpen}>
        <Dialog.Trigger asChild>
          <Button variant="ghost" size="icon" aria-label="Open navigation" data-tour="menu">
            <Menu aria-hidden />
          </Button>
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/65" />
          <Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col gap-4 overflow-y-auto border-r border-line bg-canvas p-4">
            <Dialog.Title>
              <Logo />
            </Dialog.Title>
            <OrganizationSwitcher />
            <NavigationLinks onNavigate={() => setIsOpen(false)} />
            <div className="mt-auto">
              <GettingStartedLink onNavigate={() => setIsOpen(false)} />
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <Link to="/app" className="mr-auto rounded-lg">
        <Logo isMark />
      </Link>
      <Button variant="ghost" size="icon" aria-label="Search" data-tour="search" onClick={() => openSearch(true)}>
        <Search aria-hidden />
      </Button>
      <span data-tour="notifications">
        <Notifications />
      </span>
      <UserMenu />
    </header>
  )
}
