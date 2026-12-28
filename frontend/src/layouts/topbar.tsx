import { Search } from 'lucide-react'
import { OrganizationSwitcher } from '@/features/organizations/organization-switcher'
import { Notifications, UserMenu } from '@/layouts/account'
import { useUi } from '@/stores/ui'

/** Search on the left; the workspace, notifications and account on the right. */
export function TopBar() {
  const openSearch = useUi((state) => state.setSearchOpen)
  return (
    <header className="flex h-14 shrink-0 items-center gap-3 pr-3">
      <button
        type="button"
        data-tour="search"
        onClick={() => openSearch(true)}
        className="flex h-9 w-full max-w-md items-center gap-2.5 rounded-lg border border-line bg-surface px-3 text-sm text-muted transition-colors hover:border-line-strong/50 hover:text-ink"
      >
        <Search className="size-4 shrink-0" aria-hidden />
        <span className="grow truncate text-left">Search or jump to</span>
        <kbd className="rounded-md border border-line bg-raised px-1.5 font-sans text-xs leading-5">Ctrl K</kbd>
      </button>
      <div className="ml-auto flex items-center gap-2">
        <div data-tour="workspace" className="w-52">
          <OrganizationSwitcher />
        </div>
        <span data-tour="notifications">
          <Notifications />
        </span>
        <UserMenu />
      </div>
    </header>
  )
}
