import { Building2 } from 'lucide-react'
import { motion } from 'motion/react'
import { Suspense, useEffect, useRef, type ReactNode } from 'react'
import { Outlet, useLocation } from 'react-router'
import { Toaster } from 'sonner'
import { EmptyState, QueryView, Skeleton } from '@/components/ui/states'
import { Tour } from '@/features/guide/tour'
import { useIsDesktop } from '@/hooks/use-is-desktop'
import { useOrganizations } from '@/hooks/use-organizations'
import { CommandMenu } from '@/layouts/command-menu'
import { MobileBar } from '@/layouts/mobile-bar'
import { Sidebar } from '@/layouts/sidebar'
import { TopBar } from '@/layouts/topbar'

/** Moving between tabs of one screen is not a new screen, so it does not animate. */
function screenOf(pathname: string) {
  const parts = pathname.split('/')
  return parts.slice(0, parts[2] === 'settings' ? 3 : 4).join('/')
}

/** Every screen except the profile needs an organization. */
function NeedsOrganization({ children }: { children: ReactNode }) {
  const organizations = useOrganizations()
  const { pathname } = useLocation()
  if (pathname === '/app/settings/profile') return children
  return (
    <QueryView query={organizations}>
      {(all) => (all.length > 0 ? children : <EmptyState icon={Building2} title="You are not in an organization" text="Create one from the workspace menu to continue, or ask a teammate to add you." />)}
    </QueryView>
  )
}

export function AppLayout() {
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
      <div className="flex min-h-0 min-w-0 grow flex-col">
        {isDesktop && <TopBar />}
        <main ref={content} id="content" tabIndex={-1} className="relative min-h-0 min-w-0 grow overflow-y-auto bg-panel outline-none lg:mr-2 lg:mb-2 lg:rounded-xl lg:border lg:border-line">
          <motion.div
            key={screenOf(pathname)}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.2, 0.7, 0.2, 1] }}
            className="mx-auto max-w-[84rem] px-4 py-6 md:px-8 md:py-8"
          >
            <NeedsOrganization>
              <Suspense fallback={<Skeleton />}>
                <Outlet />
              </Suspense>
            </NeedsOrganization>
          </motion.div>
        </main>
      </div>
      <CommandMenu />
      <Tour />
      <Toaster theme="dark" position="bottom-right" toastOptions={{ style: { background: 'var(--color-raised)', borderColor: 'var(--color-line)', color: 'var(--color-ink)' } }} />
    </div>
  )
}
