import { Plus, Workflow as WorkflowIcon } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { WORKFLOW_LABELS } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button'
import { FilterBar } from '@/components/ui/controls'
import { inputStyles } from '@/components/ui/field'
import { PageHeading } from '@/components/ui/panel'
import { EmptyState, QueryView } from '@/components/ui/states'
import { WorkflowRow } from '@/features/workflows/workflow-row'
import { useWorkflows } from '@/hooks/use-workspace'
import type { WorkflowStatus } from '@/types/workspace'
import { cn } from '@/utils/cn'

const FILTERS: (WorkflowStatus | 'all')[] = ['all', 'running', 'awaiting_approval', 'completed', 'failed']

export function WorkflowsPage() {
  const [params, setParams] = useSearchParams()
  const status = FILTERS.find((filter) => filter === params.get('status')) ?? 'all'
  const search = params.get('q') ?? ''
  const update = (key: string, value: string) =>
    setParams(
      (current) => {
        if (value) current.set(key, value)
        else current.delete(key)
        return current
      },
      { replace: true },
    )

  return (
    <>
      <PageHeading title="Workflows" note="Every task your agents have worked on, with its full history.">
        <ButtonLink>
          <Link to="/app/tasks/new">
            <Plus aria-hidden />
            Create AI Task
          </Link>
        </ButtonLink>
      </PageHeading>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input
          type="search"
          aria-label="Search workflows"
          placeholder="Search by title or repository"
          value={search}
          onChange={(event) => update('q', event.target.value)}
          className={cn(inputStyles, 'max-w-xs')}
        />
        <FilterBar
          label="Status"
          value={status}
          onChange={(value) => update('status', value === 'all' ? '' : value)}
          options={FILTERS.map((value) => ({ value, label: value === 'all' ? 'All' : WORKFLOW_LABELS[value] }))}
        />
      </div>
      <QueryView query={useWorkflows()}>
        {(workflows) => {
          const term = search.trim().toLowerCase()
          const visible = workflows.filter(
            (item) => (status === 'all' || item.status === status) && `${item.title} ${item.repositoryName}`.toLowerCase().includes(term),
          )
          if (visible.length === 0) {
            return <EmptyState icon={WorkflowIcon} title="No workflows match" text="Try another status or a shorter search." />
          }
          return (
            <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
              {visible.map((workflow) => (
                <WorkflowRow key={workflow.id} workflow={workflow} />
              ))}
            </ul>
          )
        }}
      </QueryView>
    </>
  )
}
