import { animate, useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { cn } from '@/utils/cn'
import { formatCompact } from '@/utils/format'

export interface Metric {
  label: string
  value: number
  note?: string
  to?: string
}

/** Counts up to the value, then stays there. */
function CountUp({ value }: { value: number }) {
  const element = useRef<HTMLSpanElement>(null)
  const previous = useRef(0)
  const isStill = useReducedMotion()
  useEffect(() => {
    const from = previous.current
    previous.current = value
    if (isStill || from === value) return
    const counter = animate(from, value, {
      duration: 0.8,
      ease: 'easeOut',
      onUpdate: (current) => {
        if (element.current) element.current.textContent = formatCompact(Math.round(current))
      },
    })
    return () => {
      counter.stop()
      previous.current = from
    }
  }, [value, isStill])
  return <span ref={element}>{formatCompact(value)}</span>
}

/** Key figures in one row, separated by hairlines. */
export function MetricStrip({ metrics, className }: { metrics: Metric[]; className?: string }) {
  return (
    <dl className={cn('grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line', className)}>
      {metrics.map(({ label, value, note, to }) => (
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
          <dd className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">
            <CountUp value={value} />
          </dd>
          {note && <dd className="mt-1 text-xs text-muted">{note}</dd>}
        </div>
      ))}
    </dl>
  )
}
