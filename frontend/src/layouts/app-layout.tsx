import { useMutation } from '@tanstack/react-query'
import { LayoutDashboard, LogOut, UserRound, UsersRound } from 'lucide-react'
import { NavLink, Outlet } from 'react-router'
import { Logo } from '@/components/logo'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { OrganizationSwitcher } from '@/features/organizations/organization-switcher'
import { useOrganizations } from '@/hooks/use-organizations'
import { logout } from '@/services/auth'
import { cn } from '@/utils/cn'
import { errorMessage } from '@/utils/form-errors'

const NAVIGATION = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard },
  { to: '/app/members', label: 'Members', icon: UsersRound },
  { to: '/app/profile', label: 'Profile', icon: UserRound },
]

export function AppLayout() {
  const signOut = useMutation({ mutationFn: logout })
  const { error, refetch } = useOrganizations()

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr]">
      <a href="#content" className="sr-only z-50 rounded-md bg-thread px-3 py-2 text-canvas focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to content
      </a>
      <div className="border-line bg-surface max-md:border-b md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:border-r">
        <div className="flex items-center justify-between px-4 pt-4 md:px-5 md:pt-5">
          <Logo />
          <Button variant="ghost" size="icon" className="md:hidden" aria-label="Sign out" isLoading={signOut.isPending} onClick={() => signOut.mutate()}>
            {!signOut.isPending && <LogOut aria-hidden />}
          </Button>
        </div>
        <div className="px-3 pt-4">
          <OrganizationSwitcher />
        </div>
        <nav aria-label="Main" className="flex gap-1 overflow-x-auto p-3 md:flex-col">
          {NAVIGATION.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end
              className={({ isActive }) =>
                cn(
                  'flex h-10 items-center gap-2.5 rounded-md px-3 text-sm transition-colors',
                  isActive ? 'bg-raised font-medium text-ink' : 'text-muted hover:bg-raised/60 hover:text-ink',
                )
              }
            >
              <Icon className="size-4" aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>
        <Button variant="ghost" className="m-3 mt-auto justify-start max-md:hidden" isLoading={signOut.isPending} onClick={() => signOut.mutate()}>
          {!signOut.isPending && <LogOut aria-hidden />}
          Sign out
        </Button>
      </div>
      <main id="content" tabIndex={-1} className="mx-auto w-full max-w-4xl px-5 py-8 outline-none md:px-10 md:py-12">
        {signOut.error && (
          <div className="mb-6">
            <Alert>You are still signed in. {errorMessage(signOut.error)}</Alert>
          </div>
        )}
        {error ? (
          <Alert>
            <p>Your organizations could not be loaded. {errorMessage(error)}</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => void refetch()}>
              Try again
            </Button>
          </Alert>
        ) : (
          <Outlet />
        )}
      </main>
    </div>
  )
}

export function PageHeading({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <header className="mb-8">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {children && <p className="mt-2 max-w-prose text-muted">{children}</p>}
    </header>
  )
}
