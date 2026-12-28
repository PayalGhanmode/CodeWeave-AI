import { CircleAlert, CircleCheck, Clock, Network } from 'lucide-react'
import type { WorkflowEvent } from '@/types/workspace'
import { cn } from '@/utils/cn'
import { formatTime } from '@/utils/format'
import { STAGES } from '@/utils/stages'

const TONES = { info: 'text-thread', success: 'text-passed', error: 'text-failed', waiting: 'text-waiting' }

export function ActivityFeed({ events, limit }: { events: WorkflowEvent[]; limit?: number }) {
  const newestFirst = events.toReversed().slice(0, limit)
  return (
    <ol className="space-y-4">
      {newestFirst.map(({ id, at, stage, tone, text }) => {
        const Icon =
          tone === 'success' ? CircleCheck : tone === 'error' ? CircleAlert : tone === 'waiting' ? Clock : stage === 'supervisor' ? Network : STAGES[stage].icon
        return (
          <li key={id} className="flex gap-3 text-sm">
            <Icon className={cn('mt-0.5 size-4 shrink-0', TONES[tone])} aria-hidden />
            <div className="min-w-0">
              <p className="flex flex-wrap gap-x-2">
                <span className="font-medium">{stage === 'supervisor' ? 'Supervisor' : STAGES[stage].agent}</span>
                <time className="text-xs leading-5 text-muted tabular-nums">{formatTime(at)}</time>
              </p>
              <p className="text-muted">{text}</p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
