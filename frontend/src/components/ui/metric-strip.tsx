import type { LucideIcon } from 'lucide-react'
import { animate, useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { IconTile, toneStyle } from '@/components/ui/icon-tile'
import { cn } from '@/utils/cn'
import { formatCompact } from '@/utils/format'
import type { Tone } from '@/utils/tones'

export interface Metric {
  label: string
  value: number
  note?: string
  to?: string
  icon: LucideIcon
  tone: Tone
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

/** Key figures, each with its own color. */
export function MetricStrip({ metrics, className }: { metrics: Metric[]; className?: string }) {
  return (
    <dl className={cn('grid grid-cols-2 gap-3', className)}>
      {metrics.map(({ label, value, note, to, icon, tone }) => (
        <div key={label} style={toneStyle(tone)} className={cn('tint relative rounded-xl p-4', to && 'transition-transform duration-200 hover:-translate-y-0.5')}>
          <IconTile icon={icon} tone={tone} size="sm" className="absolute top-4 right-4" />
          <dt className="pr-10 text-sm text-muted">
            {to ? (
              <Link to={to} className="after:absolute after:inset-0">
                {label}
              </Link>
            ) : (
              label
            )}
          </dt>
          <dd className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">
            <CountUp value={value} />
          </dd>
          {note && <dd className="mt-1 text-xs text-muted">{note}</dd>}
        </div>
      ))}
    </dl>
  )
}
