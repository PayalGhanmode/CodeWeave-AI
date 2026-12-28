import { Button } from '@/components/ui/button'

/** Also shown when a new version was deployed and this tab asks for an old file. */
export function RouteError() {
  return (
    <main className="grid min-h-dvh place-content-center justify-items-center gap-3 p-6 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">This page could not be shown</h1>
      <p className="text-muted">Reloading usually fixes it. Unsaved input on this page will be lost.</p>
      <Button variant="outline" className="mt-3" onClick={() => window.location.reload()}>
        Reload
      </Button>
    </main>
  )
}
