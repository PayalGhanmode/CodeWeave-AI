import type { ReactNode } from 'react'
import { Link, Outlet } from 'react-router'
import { Logo } from '@/components/logo'
import { Ribbon } from '@/features/landing/ribbon'

export function AuthLayout() {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col px-5 py-6 md:px-10">
        <Link to="/" className="self-start rounded-lg">
          <Logo />
        </Link>
        <main className="m-auto w-full max-w-sm py-10">
          <Outlet />
        </main>
      </div>
      <aside className="flex flex-col justify-center gap-10 overflow-hidden border-l border-line bg-surface p-12 max-lg:hidden">
        <Ribbon />
        <p className="max-w-md text-3xl font-semibold tracking-tight text-balance">
          Agents do the work. <span className="text-brand">You make the call.</span>
        </p>
      </aside>
    </div>
  )
}

export function AuthHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="mb-7">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      {children && <p className="mt-2 text-muted">{children}</p>}
    </header>
  )
}
