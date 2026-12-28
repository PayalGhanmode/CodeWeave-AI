import { Link } from 'react-router'
import { WorkflowBadge } from '@/components/ui/badge'
import { WeaveBar } from '@/features/workflows/weave'
import { useNow } from '@/hooks/use-now'
import type { Workflow } from '@/types/workspace'
import { formatAgo } from '@/utils/format'
import { STAGES } from '@/utils/stages'
import { focusStage } from '@/utils/workflow'

export function WorkflowRow({ workflow }: { workflow: Workflow }) {
  const now = useNow()
  const { id, title, status, repositoryName, createdAt, round } = workflow
  return (
    <li>
      <Link to={`/app/workflows/${id}`} className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3.5 text-sm transition-colors hover:bg-raised/60">
        <span className="min-w-0 basis-52 grow">
          <span className="block truncate text-base font-medium">{title}</span>
          <span className="mt-0.5 block truncate text-xs text-muted">
            {repositoryName}
            {status === 'running' && `, ${STAGES[focusStage(workflow)].label.toLowerCase()}`}
            {status === 'running' && round > 1 && `, round ${round}`}
          </span>
        </span>
        <WeaveBar workflow={workflow} />
        <span className="flex w-34 sm:justify-end">
          <WorkflowBadge status={status} />
        </span>
        <span className="w-16 text-right text-xs text-muted tabular-nums max-sm:hidden">{formatAgo(createdAt, now)}</span>
      </Link>
    </li>
  )
}
