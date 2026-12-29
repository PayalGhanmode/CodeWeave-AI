import { Link } from 'react-router'
import { WorkflowBadge } from '@/components/ui/badge'
import { DeleteTask } from '@/features/workflows/delete-task'
import { WeaveBar } from '@/features/workflows/weave'
import { useNow } from '@/hooks/use-now'
import type { Workflow } from '@/types/workspace'
import { formatAgo } from '@/utils/format'
import { STAGES } from '@/utils/stages'
import { focusStage } from '@/utils/workflow'

export function WorkflowRow({ workflow, canDelete = false }: { workflow: Workflow; canDelete?: boolean }) {
  const now = useNow()
  const { id, title, status, repositoryName, createdAt, round } = workflow
  return (
    <li className="flex items-center transition-colors hover:bg-raised/60">
      <Link to={`/app/workflows/${id}`} className="flex min-w-0 grow flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3.5 text-sm">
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
      {canDelete && (
        <span className="flex w-12 shrink-0">
          <DeleteTask workflow={workflow} isCompact />
        </span>
      )}
    </li>
  )
}
