import { Navigate, Outlet, useLocation } from 'react-router'
import { Logo } from '@/components/logo'
import { Button } from '@/components/ui/button'
import { restoreSession } from '@/services/auth'
import { useSession } from '@/stores/session'

function SessionPending() {
  const status = useSession((state) => state.status)
  return (
    <main className="grid min-h-dvh place-content-center justify-items-center gap-4 p-6 text-center">
      <Logo />
      {status === 'unreachable' ? (
        <>
          <p className="text-muted">The server cannot be reached.</p>
          <Button variant="outline" onClick={() => void restoreSession()}>
            Try again
          </Button>
        </>
      ) : (
        <p role="status" className="text-sm text-muted">
          Checking your session
        </p>
      )}
    </main>
  )
}

export function RequireSession() {
  const status = useSession((state) => state.status)
  const location = useLocation()
  if (status === 'signed-in') return <Outlet />
  if (status === 'signed-out') return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <SessionPending />
}

export function RequireNoSession() {
  const status = useSession((state) => state.status)
  const { state } = useLocation() as { state: { from?: string } | null }
  if (status === 'signed-in') return <Navigate to={state?.from ?? '/app'} replace />
  if (status === 'signed-out') return <Outlet />
  return <SessionPending />
}
