import { ChevronDown, Wrench } from 'lucide-react'
import { Link } from 'react-router'
import { StageBadge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button'
import { Progress } from '@/components/ui/controls'
import { Panel } from '@/components/ui/panel'
import { LiveCode } from '@/features/workflows/live-code'
import type { Stage, Workflow } from '@/types/workspace'
import { formatCompact, formatDuration, formatTime } from '@/utils/format'
import { STAGES } from '@/utils/stages'

export function StageDetail({ workflow, stage }: { workflow: Workflow; stage: Stage }) {
  const { label, agent, icon: Icon, duty, tools, input, output } = STAGES[stage.key]
  const { progress } = stage
  const needsYou = stage.key === 'approval' && stage.status === 'running'

  return (
    <Panel aria-label={`${label} details`}>
      <div className="flex items-start gap-4">
        <span className="grid size-10 shrink-0 place-content-center rounded-lg bg-violet/15 text-thread">
          <Icon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 grow">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <h2 className="font-semibold">{stage.key === 'approval' ? 'Your approval' : `${agent} agent`}</h2>
            {!needsYou && <StageBadge status={stage.status} />}
          </div>
          <p className="mt-0.5 text-sm text-muted">{duty}</p>
        </div>
      </div>

      {needsYou && (
        <div className="mt-5 rounded-xl border border-waiting/40 bg-waiting/8 p-4">
          <p className="font-medium">The agents are done. It is your turn.</p>
          <p className="mt-1 text-sm text-muted">Read the change, tests and findings, then approve, reject or ask for changes.</p>
          <ButtonLink className="mt-4">
            <Link to={`/app/approvals/${workflow.id}`}>Review and decide</Link>
          </ButtonLink>
        </div>
      )}

      {stage.key !== 'approval' && stage.status !== 'waiting' && (
        <div className="mt-5">
          <Progress value={progress} label={`${label} progress`} />
          <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <Figure label="Done" value={`${Math.round(progress * 100)}%`} />
            <Figure label="Round" value={String(stage.round)} />
            <Figure label="Time" value={formatDuration(stage.elapsedMs)} />
            <Figure label="Tokens" value={formatCompact(stage.tokens)} />
          </dl>
        </div>
      )}

      {stage.key === 'development' && stage.status !== 'waiting' && (
        <div className="mt-5">
          <LiveCode changes={workflow.results.changes} progress={progress} />
        </div>
      )}

      {stage.status === 'waiting' && (
        <dl className="mt-6 grid gap-5 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted">Starts with</dt>
            <dd className="mt-1">{input}</dd>
          </div>
          <div>
            <dt className="text-muted">Hands on</dt>
            <dd className="mt-1">{output}</dd>
          </div>
        </dl>
      )}

      {tools.length > 0 && (
        <div className="mt-6">
          <h3 className="text-sm text-muted">{stage.status === 'running' ? 'Tools in use' : 'Tools'}</h3>
          <ul className="mt-2 flex flex-wrap gap-2">
            {tools.map((tool) => (
              <li key={tool} className="flex items-center gap-1.5 rounded-md bg-raised px-2 py-1 text-xs">
                <Wrench className="size-3 text-thread" aria-hidden />
                {tool}
              </li>
            ))}
          </ul>
        </div>
      )}

      {stage.log.length > 0 && (
        <div className="mt-6">
          <h3 className="text-sm text-muted">Steps</h3>
          <ol className="mt-2 space-y-2 rounded-lg border border-line bg-panel p-3 font-mono text-xs">
            {stage.log.map(({ at, text }, index) => (
              <li key={`${at}-${index}`} className="flex gap-4">
                <time className="shrink-0 text-muted">{formatTime(at)}</time>
                <span>{text}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {stage.status === 'waiting' && <p className="mt-6 rounded-lg bg-raised/60 p-4 text-sm text-muted">{workflow.finishedAt ? 'This stage did not run.' : 'This stage starts when the stages before it are done.'}</p>}

      {stage.runs.length > 0 && (
        <details className="group mt-5 rounded-lg border border-line">
          <summary className="flex cursor-pointer list-none items-center justify-between rounded-lg px-4 py-3 text-sm font-medium hover:bg-raised/60">
            Earlier rounds ({stage.runs.length})
            <ChevronDown className="size-4 text-muted transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <ul className="divide-y divide-line border-t border-line text-sm">
            {stage.runs.map((run) => (
              <li key={run.round} className="px-4 py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-medium">Round {run.round}</span>
                  <StageBadge status={run.status} />
                  <span className="text-muted">
                    {formatDuration(run.durationMs)}, {formatCompact(run.tokens)} tokens
                  </span>
                </div>
                <p className="mt-1 text-muted">{run.summary}</p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </Panel>
  )
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-1.5">
      <dt className="text-muted">{label}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  )
}
