import { Link } from 'react-router'
import { WorkflowBadge } from '@/components/ui/badge'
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
      <Link to={`/app/workflows/${id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5 transition-colors hover:bg-raised/60">
        <span className="min-w-0 basis-56 grow">
          <span className="block truncate font-medium">{title}</span>
          <span className="mt-0.5 block truncate text-sm text-muted">
            {repositoryName}, {formatAgo(createdAt, now)}
          </span>
        </span>
        {status === 'running' && (
          <span className="text-sm text-muted">
            {STAGES[focusStage(workflow)].label}
            {round > 1 && `, round ${round}`}
          </span>
        )}
        <WorkflowBadge status={status} />
      </Link>
    </li>
  )
}
