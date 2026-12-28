import { ArrowDownRight, ArrowRight, ArrowUpRight, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { cn } from '@/utils/cn'

const TINTS = {
  violet: 'bg-violet/15 text-thread',
  electric: 'bg-electric/15 text-electric',
  passed: 'bg-passed/15 text-passed',
  failed: 'bg-failed/15 text-failed',
}

interface StatProps {
  label: string
  value: string
  icon: LucideIcon
  tint: keyof typeof TINTS
  /** Text such as "3 more than the 30 days before". */
  change?: { value: number; text: string; isGoodWhenUp: boolean }
  note?: string
  to?: string
}

export function Stat({ label, value, icon: Icon, tint, change, note, to }: StatProps) {
  const Arrow = !change || change.value === 0 ? ArrowRight : change.value > 0 ? ArrowUpRight : ArrowDownRight
  const isGood = change && change.value !== 0 && change.value > 0 === change.isGoodWhenUp
  const content = (
    <>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-muted">{label}</span>
        <span className={cn('grid size-9 shrink-0 max-sm:hidden place-content-center rounded-lg', TINTS[tint])}>
          <Icon className="size-[1.125rem]" aria-hidden />
        </span>
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{value}</p>
      {change && (
        <p className="mt-1.5 flex items-center gap-1 text-sm text-muted">
          <Arrow className={cn('size-4', change.value !== 0 && (isGood ? 'text-passed' : 'text-failed'))} aria-hidden />
          {change.text}
        </p>
      )}
      {note && <p className="mt-1.5 text-sm text-muted">{note}</p>}
    </>
  )
  const styles = 'block rounded-xl border border-line bg-surface p-4 sm:p-5'
  return to ? (
    <Link to={to} className={cn(styles, 'transition-colors hover:border-line-strong/60 hover:bg-raised/50')}>
      {content}
    </Link>
  ) : (
    <div className={styles}>{content}</div>
  )
}
