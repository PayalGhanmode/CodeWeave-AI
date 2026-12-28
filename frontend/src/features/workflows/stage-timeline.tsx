import { Check, CornerLeftUp, UserCheck, X } from 'lucide-react'
import type { Stage, StageKey, Workflow } from '@/types/workspace'
import { cn } from '@/utils/cn'
import { formatDuration } from '@/utils/format'
import { STAGES } from '@/utils/stages'
import { getStage } from '@/utils/workflow'

interface TimelineProps {
  workflow: Workflow
  selected: StageKey
  onSelect: (key: StageKey) => void
}

export function StageTimeline({ workflow, selected, onSelect }: TimelineProps) {
  const row = (key: StageKey, isLast = false) => (
    <StageRow key={key} stage={getStage(workflow, key)} isSelected={key === selected} isLast={isLast} onSelect={onSelect} />
  )
  return (
    <ol>
      {row('requirements')}
      {row('repository')}
      {row('planning')}
      <li className="relative">
        <ol>
          {row('development')}
          {row('testing')}
        </ol>
        {workflow.round > 1 && <ReworkLoop round={workflow.round} />}
      </li>
      <li className="relative pb-3">
        <Connector isDone={getStage(workflow, 'documentation').status !== 'waiting'} />
        <p className="mb-1 pl-11 text-xs text-muted">In parallel</p>
        <ol className="ml-11 divide-y divide-line rounded-lg border border-line bg-panel">
          {(['review', 'security'] as const).map((key) => (
            <ParallelRow key={key} stage={getStage(workflow, key)} isSelected={key === selected} onSelect={onSelect} />
          ))}
        </ol>
      </li>
      {row('documentation')}
      {row('approval')}
      {row('pull_request', true)}
    </ol>
  )
}

function Connector({ isDone }: { isDone: boolean }) {
  return <span aria-hidden className={cn('absolute top-8 bottom-0 left-[15px] w-0.5', isDone ? 'bg-violet/60' : 'bg-line')} />
}

function ReworkLoop({ round }: { round: number }) {
  return (
    <p className="mt-0.5 mb-3 ml-11 flex w-fit items-center gap-1.5 rounded-md bg-waiting/10 px-2 py-1 text-xs text-waiting">
      <CornerLeftUp className="size-3.5" aria-hidden />
      Rework loop: round {round} of 3
    </p>
  )
}

function StageMarker({ stage }: { stage: Stage }) {
  const isYou = stage.key === 'approval' && stage.status === 'running'
  const Icon = isYou ? UserCheck : stage.status === 'completed' ? Check : stage.status === 'failed' || stage.status === 'cancelled' ? X : STAGES[stage.key].icon
  return (
    <span
      aria-hidden
      className={cn(
        'relative z-10 grid size-8 shrink-0 place-content-center rounded-full border bg-surface',
        stage.status === 'waiting' && 'border-line text-muted',
        stage.status === 'running' && 'animate-halo border-violet bg-violet-deep text-white',
        isYou && 'animate-none border-waiting bg-waiting text-canvas',
        stage.status === 'completed' && 'border-violet/60 bg-[#211c3a] text-thread',
        stage.status === 'failed' && 'border-failed bg-[#3a1c22] text-failed',
        stage.status === 'cancelled' && 'border-line-strong text-muted',
      )}
    >
      <Icon className="size-4" strokeWidth={2.25} />
    </span>
  )
}

interface RowProps {
  stage: Stage
  isSelected: boolean
  onSelect: (key: StageKey) => void
}

function StageText({ stage }: { stage: Stage }) {
  const { label, agent } = STAGES[stage.key]
  const note =
    stage.key === 'approval' && stage.status === 'running'
      ? 'Waiting for you'
      : stage.status === 'running'
        ? `${agent} is working`
        : stage.status === 'failed'
          ? stage.key === 'approval'
            ? 'Rejected'
            : 'Failed, sent back'
          : stage.status === 'cancelled'
            ? 'Cancelled'
            : null
  return (
    <span className="min-w-0 grow">
      <span className={cn('block truncate text-sm', stage.status === 'waiting' ? 'text-muted' : 'font-medium text-ink')}>{label}</span>
      {note && <span className={cn('block truncate text-xs', stage.status === 'failed' ? 'text-failed' : note === 'Waiting for you' ? 'text-waiting' : 'text-thread')}>{note}</span>}
    </span>
  )
}

const elapsed = (stage: Stage) => stage.elapsedMs > 0 && stage.key !== 'approval' && <span className="shrink-0 text-xs text-muted tabular-nums">{formatDuration(stage.elapsedMs)}</span>
const hiddenStatus = (stage: Stage) => <span className="sr-only">, {stage.status}</span>

function StageRow({ stage, isSelected, isLast, onSelect }: RowProps & { isLast: boolean }) {
  return (
    <li className="relative pb-2">
      {!isLast && <Connector isDone={stage.status === 'completed'} />}
      <button
        type="button"
        aria-pressed={isSelected}
        onClick={() => onSelect(stage.key)}
        className={cn('flex min-h-11 w-full items-center gap-3 rounded-lg pr-3 text-left transition-colors hover:bg-raised/60', isSelected && 'bg-raised')}
      >
        <StageMarker stage={stage} />
        <StageText stage={stage} />
        {hiddenStatus(stage)}
        {elapsed(stage)}
      </button>
    </li>
  )
}

function ParallelRow({ stage, isSelected, onSelect }: RowProps) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={isSelected}
        onClick={() => onSelect(stage.key)}
        className={cn('flex min-h-12 w-full items-center gap-3 rounded-lg px-2.5 py-1.5 text-left transition-colors hover:bg-raised/60', isSelected && 'bg-raised')}
      >
        <StageMarker stage={stage} />
        <StageText stage={stage} />
        {hiddenStatus(stage)}
        {elapsed(stage)}
      </button>
    </li>
  )
}
