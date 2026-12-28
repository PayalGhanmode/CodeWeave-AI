import { Suspense, useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router'
import { Toaster } from 'sonner'
import { Skeleton } from '@/components/ui/states'
import { useIsDesktop } from '@/hooks/use-is-desktop'
import { useLiveUpdates } from '@/hooks/use-workspace'
import { CommandMenu } from '@/layouts/command-menu'
import { MobileBar } from '@/layouts/mobile-bar'
import { Sidebar } from '@/layouts/sidebar'

export function AppLayout() {
  useLiveUpdates()
  const isDesktop = useIsDesktop()
  const { pathname } = useLocation()
  const content = useRef<HTMLElement>(null)

  // The panel scrolls, not the page, so a new screen has to be moved to its top here.
  useEffect(() => {
    if (content.current) content.current.scrollTop = 0
  }, [pathname])

  return (
    <div className="flex h-dvh overflow-hidden max-lg:flex-col">
      <a href="#content" className="sr-only z-50 rounded-lg bg-violet-deep px-3 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to content
      </a>
      {isDesktop ? <Sidebar /> : <MobileBar />}
      <main ref={content} id="content" tabIndex={-1} className="relative min-h-0 min-w-0 grow overflow-y-auto bg-panel outline-none lg:my-2 lg:mr-2 lg:rounded-xl lg:border lg:border-line">
        <div className="mx-auto max-w-[84rem] px-4 py-6 md:px-8 md:py-7">
          <Suspense fallback={<Skeleton />}>
            <Outlet />
          </Suspense>
        </div>
      </main>
      <CommandMenu />
      <Toaster theme="dark" position="bottom-right" toastOptions={{ style: { background: 'var(--color-raised)', borderColor: 'var(--color-line)', color: 'var(--color-ink)' } }} />
    </div>
  )
}
