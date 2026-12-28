import { toneStyle } from '@/components/ui/icon-tile'
import { StageMarker } from '@/features/workflows/stage-marker'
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
interface Thread {
  to: StageKey
  path: string
  /** Threads that part or meet keep the color of their own stage. */
  color?: string
}
const THREADS = STAGE_ORDER.slice(1).flatMap((to): Thread[] => {
  const end = x(to)
  const start = end - STEP
  if (to === 'review' || to === 'security') return [{ to, color: STAGES[to].tone, path: `M${start},${MIDDLE}C${start + 50},${MIDDLE} ${end - 50},${y(to)} ${end},${y(to)}` }]
  if (to === 'documentation') return (['review', 'security'] as const).map((key) => ({ from: y(key), color: STAGES[key].tone })).map(({ from, color }) => ({ to, color, path: `M${start},${from}C${start + 50},${from} ${end - 50},${MIDDLE} ${end},${MIDDLE}` }))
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
    <div className="relative h-36 sm:h-44">
      <svg aria-hidden viewBox={`0 0 ${COLUMNS * STEP} 100`} preserveAspectRatio="none" className="absolute inset-0 size-full" fill="none">
        <defs>
          <linearGradient id="weave" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={COLUMNS * STEP} y2="0">
            {STAGE_ORDER.map((key) => (
              <stop key={key} offset={x(key) / (COLUMNS * STEP)} stopColor={STAGES[key].tone} />
            ))}
          </linearGradient>
        </defs>
        {THREADS.map(({ to, path, color = 'url(#weave)' }) => {
          const { status } = getStage(workflow, to)
          const isActive = status === 'running'
          return (
            <path
              key={path}
              d={path}
              vectorEffect="non-scaling-stroke"
              strokeWidth={status === 'waiting' ? 1 : 1.75}
              stroke={color}
              opacity={status === 'waiting' ? 0.5 : 1}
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
  const { label, short } = STAGES[key]
  const needsYou = key === 'approval' && status === 'running'
  const content = (
    <>
      <StageMarker stage={stage} className={cn('size-7 sm:size-11 [&_svg]:size-3.5 sm:[&_svg]:size-5', isSelected && 'ring-2 ring-ink ring-offset-3 ring-offset-surface')} />
      <span aria-hidden className={cn('absolute left-1/2 -translate-x-1/2 text-sm whitespace-nowrap max-md:hidden', key === 'review' ? 'bottom-full mb-2' : 'top-full mt-2', status === 'waiting' && !isSelected ? 'text-muted' : 'font-medium text-ink')}>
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

const SEGMENT = { waiting: 'opacity-30', running: 'animate-pulse', completed: '', failed: 'bg-failed!', cancelled: 'bg-line-strong! opacity-30' }

/** The same run as one small bar, for lists. */
export function WeaveBar({ workflow }: { workflow: Workflow }) {
  const done = workflow.stages.filter(({ status }) => status === 'completed').length
  return (
    <span role="img" aria-label={`${done} of ${workflow.stages.length} stages done`} className="flex gap-0.5">
      {workflow.stages.map(({ key, status }) => (
        <span key={key} style={toneStyle(STAGES[key].tone)} className={cn('h-4 w-1.5 rounded-full bg-(--tone)', SEGMENT[workflow.status === 'cancelled' && status === 'waiting' ? 'cancelled' : status])} />
      ))}
    </span>
  )
}
