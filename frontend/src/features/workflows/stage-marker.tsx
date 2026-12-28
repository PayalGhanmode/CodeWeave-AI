import { Check, UserCheck, X } from 'lucide-react'
import { toneStyle } from '@/components/ui/icon-tile'
import type { Stage } from '@/types/workspace'
import { cn } from '@/utils/cn'
import { STAGES } from '@/utils/stages'

/** A stage as a colored dot: an outline before it runs, solid while it works, a check once it is done. */
export function StageMarker({ stage, className }: { stage: Stage; className?: string }) {
  const { key, status } = stage
  const { icon, tone } = STAGES[key]
  const isYou = key === 'approval' && status === 'running'
  const Icon = isYou ? UserCheck : status === 'completed' ? Check : status === 'failed' || status === 'cancelled' ? X : icon
  return (
    <span
      aria-hidden
      style={toneStyle(tone)}
      className={cn(
        'relative z-10 grid size-9 shrink-0 place-content-center rounded-full transition-colors [&_svg]:size-4',
        status === 'waiting' && 'tone-outline',
        status === 'running' && 'tile',
        status === 'running' && !isYou && 'animate-halo',
        status === 'completed' && 'tone-done',
        status === 'failed' && 'border border-failed bg-[#3d1c27] text-failed',
        status === 'cancelled' && 'border border-line-strong bg-surface text-muted',
        className,
      )}
    >
      <Icon strokeWidth={2.25} />
    </span>
  )
}
