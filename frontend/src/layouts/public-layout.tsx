import { Link, Outlet, ScrollRestoration } from 'react-router'
import { Logo } from '@/components/logo'
import { ButtonLink } from '@/components/ui/button'
import { useSession } from '@/stores/session'

const LINKS = [
  ['/#product', 'Product'],
  ['/features', 'Features'],
  ['/#stack', 'Tech stack'],
] as const

export function PublicLayout() {
  const isSignedIn = useSession((state) => state.status === 'signed-in')
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line/60 bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-5 md:px-8">
          <Link to="/" className="rounded-lg">
            <Logo />
          </Link>
          <nav aria-label="Main" className="mx-auto hidden gap-1 md:flex">
            {LINKS.map(([to, label]) => (
              <Link key={to} to={to} className="rounded-lg px-3 py-2 text-sm text-muted transition-colors hover:text-ink">
                {label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-1 max-md:ml-auto">
            {!isSignedIn && (
              <ButtonLink variant="ghost" className="max-sm:px-2.5">
                <Link to="/login">Sign in</Link>
              </ButtonLink>
            )}
            <ButtonLink className="max-sm:px-3">
              <Link to={isSignedIn ? '/app' : '/register'}>{isSignedIn ? 'Open app' : 'Get started'}</Link>
            </ButtonLink>
          </div>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-muted md:px-8">
          <Logo className="text-ink" />
          <nav aria-label="Footer" className="flex flex-wrap gap-5">
            {LINKS.map(([to, label]) => (
              <Link key={to} to={to} className="hover:text-ink">
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </footer>
      <ScrollRestoration />
    </>
  )
}
