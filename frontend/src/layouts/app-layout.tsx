import { Suspense } from 'react'
import { Outlet, ScrollRestoration } from 'react-router'
import { Toaster } from 'sonner'
import { Skeleton } from '@/components/ui/states'
import { useLiveUpdates } from '@/hooks/use-workspace'
import { Sidebar } from '@/layouts/sidebar'
import { Topbar } from '@/layouts/topbar'

export function AppLayout() {
  useLiveUpdates()
  return (
    <div className="flex min-h-dvh">
      <a href="#content" className="sr-only z-50 rounded-lg bg-violet-deep px-3 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to content
      </a>
      <Sidebar />
      <div className="min-w-0 grow">
        <Topbar />
        <main id="content" tabIndex={-1} className="mx-auto max-w-[88rem] px-4 py-6 outline-none md:px-8 md:py-8">
          <Suspense fallback={<Skeleton />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      <ScrollRestoration />
      <Toaster theme="dark" position="bottom-right" toastOptions={{ style: { background: '#191d3a', borderColor: '#242a4c', color: '#eef0fb' } }} />
    </div>
  )
}
