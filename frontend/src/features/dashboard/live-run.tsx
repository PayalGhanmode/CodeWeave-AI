import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { Panel } from '@/components/ui/panel'
import { Weave } from '@/features/workflows/weave'
import type { Workflow } from '@/types/workspace'
import { formatCompact, formatDuration } from '@/utils/format'
import { STAGES } from '@/utils/stages'
import { activeTime, focusStage, getStage, totalTokens } from '@/utils/workflow'

/** The run that agents are working on right now. */
export function LiveRun({ workflow }: { workflow: Workflow }) {
  const key = focusStage(workflow)
  const latest = getStage(workflow, key).log.at(-1)?.text
  return (
    <Panel aria-labelledby="live-run" className="p-0">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 pt-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span aria-hidden className="size-2 shrink-0 animate-halo rounded-full bg-violet" />
          <h2 id="live-run" className="truncate text-sm font-semibold">
            {workflow.title}
          </h2>
          <span className="truncate text-sm text-muted max-md:hidden">{workflow.repositoryName}</span>
        </div>
        <Link to={`/app/workflows/${workflow.id}`} className="flex items-center gap-1.5 text-sm text-thread underline-offset-4 hover:underline">
          Watch live
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
      <div className="px-1 py-5 sm:px-3">
        <Weave workflow={workflow} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t border-line px-5 py-3 text-sm">
        <p className="min-w-0 truncate">
          <span className="font-medium">{STAGES[key].agent}</span> <span className="text-muted">{latest}</span>
        </p>
        <p className="flex gap-5 text-muted tabular-nums">
          <span>{formatDuration(activeTime(workflow))} of agent time</span>
          <span>{formatCompact(totalTokens(workflow))} tokens</span>
        </p>
      </div>
    </Panel>
  )
}
