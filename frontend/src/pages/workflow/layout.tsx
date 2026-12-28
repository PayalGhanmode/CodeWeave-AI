import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet, useOutletContext, useParams } from 'react-router'
import { WorkflowBadge } from '@/components/ui/badge'
import { Button, ButtonLink } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { QueryView } from '@/components/ui/states'
import { useAction, useWorkflow } from '@/hooks/use-workspace'
import { cancelWorkflow } from '@/services/workspace'
import type { Workflow } from '@/types/workspace'
import { cn } from '@/utils/cn'
import { formatCompact, formatDuration } from '@/utils/format'
import { activeTime, hasFinished, totalTokens } from '@/utils/workflow'

export const useCurrentWorkflow = () => useOutletContext<Workflow>()

export function WorkflowLayout() {
  const { workflowId = '' } = useParams()
  const query = useWorkflow(workflowId)
  return (
    <>
      <Link to="/app/workflows" className="mb-4 inline-flex items-center gap-2 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden />
        All workflows
      </Link>
      <QueryView query={query}>
        {(workflow) => (
          <>
            <WorkflowHeader workflow={workflow} />
            <WorkflowTabs workflow={workflow} />
            <Outlet context={workflow} />
          </>
        )}
      </QueryView>
    </>
  )
}

function WorkflowHeader({ workflow }: { workflow: Workflow }) {
  const [isCancelling, setIsCancelling] = useState(false)
  const cancel = useAction(cancelWorkflow, 'Workflow cancelled')
  return (
    <header className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
      <div className="min-w-0 basis-96 grow">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">{workflow.title}</h1>
          <WorkflowBadge status={workflow.status} />
        </div>
        <p className="mt-1.5 max-w-prose text-muted">{workflow.description}</p>
        <p className="mt-2 font-mono text-xs text-muted">
          {workflow.repositoryName} / {workflow.branch}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-6">
        <dl className="flex gap-6 text-sm">
          <div>
            <dt className="text-muted">Agent time</dt>
            <dd className="mt-0.5 text-lg font-semibold tabular-nums">{formatDuration(activeTime(workflow))}</dd>
          </div>
          <div>
            <dt className="text-muted">Tokens</dt>
            <dd className="mt-0.5 text-lg font-semibold tabular-nums">{formatCompact(totalTokens(workflow))}</dd>
          </div>
        </dl>
        {workflow.status === 'running' && (
          <Button variant="danger" onClick={() => setIsCancelling(true)}>
            Cancel
          </Button>
        )}
        {workflow.status === 'awaiting_approval' && (
          <ButtonLink>
            <Link to={`/app/approvals/${workflow.id}`}>Review and decide</Link>
          </ButtonLink>
        )}
      </div>
      <Dialog open={isCancelling} onOpenChange={setIsCancelling} title="Cancel this workflow?" description="The agents stop right away. Nothing has been sent to GitHub, and the history is kept.">
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setIsCancelling(false)}>
            Keep running
          </Button>
          <Button variant="danger" isLoading={cancel.isPending} onClick={() => cancel.mutate(workflow.id, { onSuccess: () => setIsCancelling(false) })}>
            Cancel workflow
          </Button>
        </div>
      </Dialog>
    </header>
  )
}

function WorkflowTabs({ workflow }: { workflow: Workflow }) {
  const { changes, tests, findings } = workflow.results
  const security = findings.filter(({ source }) => source === 'security').length
  const tabs: [string, string, number | null][] = [
    ['', 'Live workspace', null],
    ['changes', 'Changes', hasFinished(workflow, 'development') ? changes.length : null],
    ['tests', 'Tests', hasFinished(workflow, 'testing') ? tests.length : null],
    ['review', 'Code review', hasFinished(workflow, 'review') ? findings.length : null],
    ['security', 'Security', hasFinished(workflow, 'security') ? security : null],
  ]
  return (
    <nav aria-label="Workflow" className="mt-6 mb-6 flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map(([path, label, count]) => (
        <NavLink
          key={label}
          to={path}
          end
          className={({ isActive }) =>
            cn('-mb-px flex h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-sm transition-colors', isActive ? 'border-violet font-medium text-ink' : 'border-transparent text-muted hover:text-ink')
          }
        >
          {label}
          {count !== null && <span className="rounded-full bg-raised px-2 text-xs leading-5 text-muted">{count}</span>}
        </NavLink>
      ))}
    </nav>
  )
}
