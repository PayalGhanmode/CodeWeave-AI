import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router'
import { cn } from '@/utils/cn'

export interface Metric {
  label: string
  value: string
  /** Compared with the period before. */
  change?: { value: number; text: string; isGoodWhenUp: boolean }
  note?: string
  to?: string
}

/** Key figures in one row, separated by hairlines. */
export function MetricStrip({ metrics, className }: { metrics: Metric[]; className?: string }) {
  return (
    <dl className={cn('grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line', className)}>
      {metrics.map(({ label, value, change, note, to }) => {
        const isGood = change && change.value > 0 === change.isGoodWhenUp
        const Arrow = change && change.value < 0 ? ArrowDownRight : ArrowUpRight
        return (
          <div key={label} className={cn('relative bg-surface px-4 py-3.5', to && 'transition-colors hover:bg-raised')}>
            <dt className="text-sm text-muted">
              {to ? (
                <Link to={to} className="after:absolute after:inset-0">
                  {label}
                </Link>
              ) : (
                label
              )}
            </dt>
            <dd className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{value}</dd>
            {change && (
              <dd className="mt-1 flex items-center gap-1 text-xs text-muted">
                {change.value !== 0 && <Arrow className={cn('size-3.5 shrink-0', isGood ? 'text-passed' : 'text-failed')} aria-hidden />}
                {change.text}
              </dd>
            )}
            {note && <dd className="mt-1 text-xs text-muted">{note}</dd>}
          </div>
        )
      })}
    </dl>
  )
}
