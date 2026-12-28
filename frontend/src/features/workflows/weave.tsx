import { Check, X } from 'lucide-react'
import type { Stage, StageKey, Workflow } from '@/types/workspace'
import { cn } from '@/utils/cn'
import { STAGE_ORDER, STAGES } from '@/utils/stages'
import { getStage } from '@/utils/workflow'

const STEP = 100
const MIDDLE = 50
/** Review and security share one column, on separate threads. */
const COLUMN: Record<StageKey, number> = { requirements: 0, repository: 1, planning: 2, development: 3, testing: 4, review: 5, security: 5, documentation: 6, approval: 7, pull_request: 8 }
const COLUMNS = 9
const HEIGHT: Partial<Record<StageKey, number>> = { review: 20, security: 80 }

const x = (key: StageKey) => COLUMN[key] * STEP + STEP / 2
const y = (key: StageKey) => HEIGHT[key] ?? MIDDLE

/** Two threads that cross between stages, and part where work runs in parallel. */
const THREADS: { to: StageKey; path: string }[] = STAGE_ORDER.slice(1).flatMap((to): { to: StageKey; path: string }[] => {
  const end = x(to)
  const start = end - STEP
  if (to === 'review' || to === 'security') return [{ to, path: `M${start},${MIDDLE}C${start + 50},${MIDDLE} ${end - 50},${y(to)} ${end},${y(to)}` }]
  if (to === 'documentation') return [20, 80].map((from) => ({ to, path: `M${start},${from}C${start + 50},${from} ${end - 50},${MIDDLE} ${end},${MIDDLE}` }))
  return [-26, 26].map((bend) => ({ to, path: `M${start},${MIDDLE}C${start + 40},${MIDDLE + bend} ${end - 40},${MIDDLE - bend} ${end},${MIDDLE}` }))
})

interface WeaveProps {
  workflow: Pick<Workflow, 'stages' | 'round'>
  selected?: StageKey
  onSelect?: (key: StageKey) => void
}

/** The whole run at a glance. */
export function Weave({ workflow, selected, onSelect }: WeaveProps) {
  return (
    <div className="relative h-36 sm:h-40">
      <svg aria-hidden viewBox={`0 0 ${COLUMNS * STEP} 100`} preserveAspectRatio="none" className="absolute inset-0 size-full" fill="none">
        <defs>
          <linearGradient id="weave" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={COLUMNS * STEP} y2="0">
            <stop stopColor="#a45cff" />
            <stop offset="1" stopColor="#4c9dff" />
          </linearGradient>
        </defs>
        {THREADS.map(({ to, path }) => {
          const { status } = getStage(workflow, to)
          const isActive = status === 'running'
          return (
            <path
              key={path}
              d={path}
              vectorEffect="non-scaling-stroke"
              strokeWidth={status === 'waiting' ? 1 : 1.75}
              stroke={status === 'waiting' ? 'var(--color-line-strong)' : 'url(#weave)'}
              opacity={status === 'waiting' ? 0.45 : 1}
              className={cn(isActive && 'animate-flow')}
            />
          )
        })}
        {workflow.round > 1 && (
          <path d={`M${x('testing')},36C${x('testing')},8 ${x('development')},8 ${x('development')},36`} vectorEffect="non-scaling-stroke" strokeWidth="1.5" strokeDasharray="3 4" stroke="var(--color-waiting)" />
        )}
      </svg>
      {workflow.round > 1 && (
        <p className="absolute top-0 -translate-x-1/2 text-xs whitespace-nowrap text-waiting" style={{ left: `${(4 / COLUMNS) * 100}%` }}>
          Round {workflow.round} of 3
        </p>
      )}
      <ol aria-label="Stages">
        {STAGE_ORDER.map((key) => (
          <WeaveNode key={key} stage={getStage(workflow, key)} isSelected={selected === key} onSelect={onSelect} />
        ))}
      </ol>
    </div>
  )
}

function WeaveNode({ stage, isSelected, onSelect }: { stage: Stage; isSelected: boolean; onSelect?: (key: StageKey) => void }) {
  const { key, status } = stage
  const { icon, label, short } = STAGES[key]
  const needsYou = key === 'approval' && status === 'running'
  const Icon = status === 'completed' ? Check : status === 'failed' || status === 'cancelled' ? X : icon
  const content = (
    <>
      <span
        aria-hidden
        className={cn(
          'grid size-7 place-content-center rounded-full border bg-surface transition-colors sm:size-8',
          status === 'waiting' && 'border-line text-muted',
          status === 'completed' && 'border-violet/60 bg-[#211c3a] text-thread',
          status === 'running' && 'animate-halo border-violet bg-violet-deep text-white',
          needsYou && 'animate-none border-waiting bg-waiting text-canvas',
          status === 'failed' && 'border-failed bg-[#3a1c22] text-failed',
          status === 'cancelled' && 'border-line-strong text-muted',
          isSelected && 'ring-2 ring-ink/70 ring-offset-2 ring-offset-surface',
        )}
      >
        <Icon className="size-3.5 sm:size-4" strokeWidth={2.25} />
      </span>
      <span aria-hidden className={cn('absolute left-1/2 -translate-x-1/2 text-xs whitespace-nowrap max-md:hidden', key === 'review' ? 'bottom-full mb-1.5' : 'top-full mt-1.5', status === 'waiting' ? 'text-muted' : 'text-ink')}>
        {short}
      </span>
      <span className="sr-only">
        {label}, {needsYou ? 'waiting for you' : status}
      </span>
    </>
  )
  return (
    <li className="absolute -translate-1/2" style={{ left: `${(x(key) / (COLUMNS * STEP)) * 100}%`, top: `${y(key)}%` }}>
      {onSelect ? (
        <button type="button" aria-pressed={isSelected} onClick={() => onSelect(key)} className="relative block rounded-full">
          {content}
        </button>
      ) : (
        <span className="relative block">{content}</span>
      )}
    </li>
  )
}

const SEGMENT = { waiting: 'bg-line', running: 'bg-violet', completed: 'bg-violet/45', failed: 'bg-failed', cancelled: 'bg-line-strong' }

/** The same run as one small bar, for lists. */
export function WeaveBar({ workflow }: { workflow: Workflow }) {
  const done = workflow.stages.filter(({ status }) => status === 'completed').length
  return (
    <span role="img" aria-label={`${done} of ${workflow.stages.length} stages done`} className="flex gap-0.5">
      {workflow.stages.map(({ key, status }) => (
        <span key={key} className={cn('h-3.5 w-1.5 rounded-[2px]', SEGMENT[status], key === 'approval' && status === 'running' && 'bg-waiting')} />
      ))}
    </span>
  )
}
