import type { UseQueryResult } from '@tanstack/react-query'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { IconTile, toneStyle } from '@/components/ui/icon-tile'
import { TONES, type Tone } from '@/utils/tones'

export function EmptyState({ icon, tone = TONES.violet, title, text, children }: { icon: LucideIcon; tone?: Tone; title: string; text: string; children?: ReactNode }) {
  return (
    <div style={toneStyle(tone)} className="tint grid justify-items-center rounded-2xl px-6 py-14 text-center">
      <IconTile icon={icon} tone={tone} size="lg" className="mb-5 size-16 rounded-3xl [&_svg]:size-8" />
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      <p className="mt-1.5 max-w-md text-muted">{text}</p>
      {children && <div className="mt-5 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  )
}

export function Skeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">Loading</span>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="h-14 animate-pulse rounded-lg bg-surface" />
      ))}
    </div>
  )
}

/** Shows the loading and error states of a query, and its content once there is data. */
export function QueryView<T>({ query, rows, children }: { query: UseQueryResult<T>; rows?: number; children: (data: T) => ReactNode }) {
  if (query.data !== undefined) return children(query.data)
  if (!query.error) return <Skeleton rows={rows} />
  return (
    <Alert>
      <p>{query.error.message}</p>
      <Button variant="outline" size="sm" className="mt-3" onClick={() => void query.refetch()}>
        Try again
      </Button>
    </Alert>
  )
}
