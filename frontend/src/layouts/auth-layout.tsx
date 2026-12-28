import { Link, Outlet } from 'react-router'
import { Braid } from '@/components/braid'
import { Logo } from '@/components/logo'

export function AuthLayout() {
  return (
    <div className="flex min-h-dvh flex-col overflow-hidden px-5 py-6">
      <Link to="/" className="self-start rounded-md">
        <Logo />
      </Link>
      <main className="m-auto w-full max-w-sm py-10">
        <Outlet />
      </main>
      <Braid className="-mx-5 w-[calc(100%+2.5rem)] opacity-50" />
    </div>
  )
}

export function AuthHeading({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <header className="mb-7">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {children && <p className="mt-2 text-sm text-muted">{children}</p>}
    </header>
  )
}
