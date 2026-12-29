import { Plus, ListChecks } from 'lucide-react'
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
import { TONES } from '@/utils/tones'

const FILTERS: (WorkflowStatus | 'all')[] = ['all', 'queued', 'running', 'drafted', 'awaiting_approval', 'completed', 'failed', 'cancelled']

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
      <PageHeading icon={ListChecks} tone={TONES.orange} title="Tasks" note="Every task in this workspace, from the queue to the pull request.">
        <ButtonLink>
          <Link to="/app/tasks/new">
            <Plus aria-hidden />
            New task
          </Link>
        </ButtonLink>
      </PageHeading>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input
          type="search"
          aria-label="Search tasks"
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
            const isFiltered = workflows.length > 0
            return <EmptyState icon={ListChecks} tone={TONES.orange} title={isFiltered ? 'No tasks match' : 'No tasks yet'} text={isFiltered ? 'Try another status or a shorter search.' : 'Describe a change and it joins the queue.'} />
          }
          return (
            <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
              {visible.map((workflow) => (
                <WorkflowRow key={workflow.id} workflow={workflow} canDelete />
              ))}
            </ul>
          )
        }}
      </QueryView>
    </>
  )
}
