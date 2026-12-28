import { lazy, Suspense, type ComponentProps } from 'react'

const Diff = lazy(async () => ({ default: (await import('@/components/code/viewers')).DiffViewer }))
const Code = lazy(async () => ({ default: (await import('@/components/code/viewers')).CodeViewer }))
const fallback = (
  <p role="status" className="grid h-full place-content-center text-sm text-muted">
    Loading code
  </p>
)

/** The editor is large, so it is loaded only when code is shown. */
export const LazyDiffViewer = (props: ComponentProps<typeof Diff>) => (
  <Suspense fallback={fallback}>
    <Diff {...props} />
  </Suspense>
)
export const LazyCodeViewer = (props: ComponentProps<typeof Code>) => (
  <Suspense fallback={fallback}>
    <Code {...props} />
  </Suspense>
)
