import { Link } from 'react-router'
import { ButtonLink } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <main className="grid min-h-dvh place-content-center justify-items-center gap-3 p-6 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">This page does not exist</h1>
      <p className="text-muted">The address may be mistyped, or the page may have moved.</p>
      <ButtonLink variant="outline" className="mt-3">
        <Link to="/">Go to the start page</Link>
      </ButtonLink>
    </main>
  )
}
