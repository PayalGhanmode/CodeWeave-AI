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
      <aside className="relative m-3 flex flex-col justify-end overflow-hidden rounded-2xl border border-line bg-surface p-12 lit max-lg:hidden">
        <Ribbon className="absolute top-[14%] -right-32 w-[58rem]" />
        <p className="relative max-w-md text-4xl leading-tight font-semibold tracking-[-0.03em]">
          Agents do the work. <span className="block text-muted">You make the call.</span>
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
