import { useState } from 'react'
import { Link } from 'react-router'
import { ChartCard } from '@/components/charts/chart-card'
import { StackedBars } from '@/components/charts/time-charts'
import { RiskBadge } from '@/components/ui/badge'
import { FilterBar } from '@/components/ui/controls'
import { MetricStrip } from '@/components/ui/metric-strip'
import { PageHeading, Panel, PanelHeader } from '@/components/ui/panel'
import { QueryView } from '@/components/ui/states'
import { LiveRun } from '@/features/dashboard/live-run'
import { NextStep } from '@/features/dashboard/next-step'
import { WorkflowRow } from '@/features/workflows/workflow-row'
import { useNow } from '@/hooks/use-now'
import { useRepositories, useUsage, useWorkflows } from '@/hooks/use-workspace'
import { useSession } from '@/stores/session'
import type { DailyUsage, Repository, Workflow } from '@/types/workspace'
import { formatAgo, formatCompact, formatDate, plural } from '@/utils/format'
import { comparePeriods, groupDays, RANGES, type Range } from '@/utils/usage'
import { assessRisk } from '@/utils/workflow'

const ACTIVITY = [
  { key: 'completed', label: 'Completed', color: 'var(--color-series-1)' },
  { key: 'failed', label: 'Failed', color: 'var(--color-series-failed)' },
]
const more = (to: string, label: string) => (
  <Link to={to} className="text-sm text-muted underline-offset-4 hover:text-ink hover:underline">
    {label}
  </Link>
)

/** One sentence that says where things stand. */
function summarizeWork(workflows: Workflow[]) {
  const running = workflows.filter(({ status }) => status === 'running').length
  const pending = workflows.filter(({ status }) => status === 'awaiting_approval').length
  return `${running ? plural(running, 'run') : 'No runs'} in progress. ${pending ? `${plural(pending, 'change')} waiting for you.` : 'Nothing is waiting for you.'}`
}

export function DashboardPage() {
  const name = useSession((state) => state.user?.name)
  const repositories = useRepositories()
  const workflows = useWorkflows()
  const usage = useUsage()

  return (
    <>
      <PageHeading title="Dashboard" note={workflows.data ? `Hi ${name}. ${summarizeWork(workflows.data)}` : `Hi ${name}.`} />
      <QueryView query={repositories}>
        {(repositoryList) => (
          <QueryView query={workflows}>
            {(workflowList) => <QueryView query={usage}>{(days) => <Overview repositories={repositoryList} workflows={workflowList} usage={days} />}</QueryView>}
          </QueryView>
        )}
      </QueryView>
    </>
  )
}

function Overview({ repositories, workflows, usage }: { repositories: Repository[]; workflows: Workflow[]; usage: DailyUsage[] }) {
  const now = useNow()
  const running = workflows.filter(({ status }) => status === 'running')
  const pending = workflows.filter(({ status }) => status === 'awaiting_approval')

  return (
    <div className="space-y-4">
      <NextStep repositories={repositories} workflows={workflows} />
      {running.map((workflow) => (
        <LiveRun key={workflow.id} workflow={workflow} />
      ))}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <Panel className="overflow-hidden p-0">
          <div className="px-4 pt-4">
            <PanelHeader title="Recent workflows">{more('/app/workflows', 'View all')}</PanelHeader>
          </div>
          <ul className="divide-y divide-line border-t border-line">
            {workflows.slice(0, 6).map((workflow) => (
              <WorkflowRow key={workflow.id} workflow={workflow} />
            ))}
          </ul>
        </Panel>
        <div className="grid gap-4 md:max-xl:grid-cols-2">
          <Panel className="p-4">
            <PanelHeader title="Pending approvals">{more('/app/approvals', 'View all')}</PanelHeader>
            {pending.length === 0 && <p className="text-sm text-muted">Nothing is waiting for you.</p>}
            <ul className="-mx-2">
              {pending.slice(0, 3).map((workflow) => (
                <li key={workflow.id}>
                  <Link to={`/app/approvals/${workflow.id}`} className="flex items-center justify-between gap-3 rounded-lg p-2 text-sm transition-colors hover:bg-raised">
                    <span className="truncate font-medium">{workflow.title}</span>
                    <RiskBadge level={assessRisk(workflow).level} />
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel className="p-4">
            <PanelHeader title="Repositories">{more('/app/repositories', 'View all')}</PanelHeader>
            <ul className="-mx-2">
              {repositories.slice(0, 3).map(({ id, name, index }) => (
                <li key={id}>
                  <Link to={`/app/repositories/${id}`} className="flex items-center justify-between gap-3 rounded-lg p-2 text-sm transition-colors hover:bg-raised">
                    <span className="truncate font-medium">{name}</span>
                    <span className="shrink-0 text-xs text-muted">{index.status === 'indexing' ? 'Indexing' : `Indexed ${formatAgo(index.at, now)}`}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>

      <Performance repositories={repositories} active={running.length} usage={usage} />
    </div>
  )
}

function Performance({ repositories, active, usage }: { repositories: Repository[]; active: number; usage: DailyUsage[] }) {
  const [range, setRange] = useState<Range>('30')
  const { days, current, previous } = comparePeriods(usage, range)
  const isGrouped = range === '90'
  const rows = isGrouped ? groupDays(days, 10) : days
  const compare = (value: number, isGoodWhenUp: boolean) => ({
    value,
    isGoodWhenUp,
    text: value === 0 ? 'Same as before' : `${Math.abs(value)} ${value > 0 ? 'more' : 'fewer'} than before`,
  })

  return (
    <section aria-labelledby="performance" className="space-y-4 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="performance" className="font-semibold">
          Performance
        </h2>
        <FilterBar label="Period" value={range} onChange={setRange} options={[...RANGES]} />
      </div>
      <MetricStrip
        className="md:grid-cols-3 xl:grid-cols-6"
        metrics={[
          { label: 'Repositories', value: String(repositories.length), note: 'Connected', to: '/app/repositories' },
          { label: 'Active workflows', value: String(active), note: 'Right now', to: '/app/workflows?status=running' },
          { label: 'Completed', value: String(current.completed), change: compare(current.completed - previous.completed, true) },
          { label: 'Failed', value: String(current.failed), change: compare(current.failed - previous.failed, false) },
          { label: 'Success rate', value: `${current.successRate.toFixed(1)}%`, note: `${current.minutes.toFixed(1)} min average run` },
          { label: 'Tokens used', value: formatCompact(current.tokens), note: 'All agents', to: '/app/analytics' },
        ]}
      />
      <ChartCard
        title="Agent activity"
        note={isGrouped ? 'Finished workflows, every 10 days' : 'Finished workflows per day'}
        series={ACTIVITY}
        rows={rows}
        rowLabel={({ day }) => formatDate(day)}
        value={(row, key) => String(row[key as 'completed'])}
      >
        <StackedBars rows={rows.map((row) => ({ ...row }))} series={ACTIVITY} format={String} />
      </ChartCard>
    </section>
  )
}
