import type { ComponentProps, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { IconTile } from '@/components/ui/icon-tile'
import { cn } from '@/utils/cn'
import type { Tone } from '@/utils/tones'

export function Panel({ className, ...props }: ComponentProps<'section'>) {
  return <section className={cn('min-w-0 rounded-xl border border-line bg-surface p-5 lit', className)} {...props} />
}

export function PanelHeader({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
      <div className="min-w-0">
        <h2 className="font-semibold">{title}</h2>
        {note && <p className="mt-0.5 text-sm text-muted">{note}</p>}
      </div>
      {children}
    </div>
  )
}

interface PageHeadingProps {
  title: string
  note?: ReactNode
  /** The icon and color this section has in the menu. */
  icon?: LucideIcon
  tone?: Tone
  children?: ReactNode
}

export function PageHeading({ title, note, icon, tone, children }: PageHeadingProps) {
  return (
    <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-4">
        {icon && tone && <IconTile icon={icon} tone={tone} size="lg" className="max-sm:hidden" />}
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>
          {note && <p className="mt-1 max-w-prose text-sm text-muted">{note}</p>}
        </div>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  )
}
