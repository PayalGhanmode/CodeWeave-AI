import { CircleCheckBig, CircleX, FolderGit2, Plus, Rocket } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { ChartCard } from '@/components/charts/chart-card'
import { StackedBars } from '@/components/charts/time-charts'
import { RiskBadge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button'
import { FilterBar } from '@/components/ui/controls'
import { PageHeading, Panel, PanelHeader } from '@/components/ui/panel'
import { QueryView } from '@/components/ui/states'
import { Stat } from '@/components/ui/stat'
import { NextStep } from '@/features/dashboard/next-step'
import { WorkflowRow } from '@/features/workflows/workflow-row'
import { useNow } from '@/hooks/use-now'
import { useRepositories, useUsage, useWorkflows } from '@/hooks/use-workspace'
import { useSession } from '@/stores/session'
import type { DailyUsage, Repository, Workflow } from '@/types/workspace'
import { formatAgo, formatCompact, formatDate } from '@/utils/format'
import { comparePeriods, groupDays, RANGES, type Range } from '@/utils/usage'
import { assessRisk } from '@/utils/workflow'

const ACTIVITY = [
  { key: 'completed', label: 'Completed', color: 'var(--color-series-1)' },
  { key: 'failed', label: 'Failed', color: 'var(--color-series-failed)' },
]
const more = (to: string, label: string) => (
  <Link to={to} className="text-sm text-thread underline-offset-4 hover:underline">
    {label}
  </Link>
)

export function DashboardPage() {
  const name = useSession((state) => state.user?.name)
  const [range, setRange] = useState<Range>('30')
  const repositories = useRepositories()
  const workflows = useWorkflows()
  const usage = useUsage()

  return (
    <>
      <PageHeading title="Dashboard" note={`Welcome back, ${name}. Here is what your agents are doing.`}>
        <FilterBar label="Period" value={range} onChange={setRange} options={[...RANGES]} />
        <ButtonLink>
          <Link to="/app/tasks/new">
            <Plus aria-hidden />
            Create AI Task
          </Link>
        </ButtonLink>
      </PageHeading>
      <QueryView query={repositories}>
        {(repositoryList) => (
          <QueryView query={workflows}>
            {(workflowList) => (
              <QueryView query={usage}>{(days) => <Overview repositories={repositoryList} workflows={workflowList} usage={days} range={range} />}</QueryView>
            )}
          </QueryView>
        )}
      </QueryView>
    </>
  )
}

function Overview({ repositories, workflows, usage, range }: { repositories: Repository[]; workflows: Workflow[]; usage: DailyUsage[]; range: Range }) {
  const now = useNow()
  const { days, current, previous } = comparePeriods(usage, range)
  const rows = range === '90' ? groupDays(days, 7) : days
  const pending = workflows.filter(({ status }) => status === 'awaiting_approval')
  const active = workflows.filter(({ status }) => status === 'running').length
  const compare = (value: number, isGoodWhenUp: boolean) => ({
    value,
    isGoodWhenUp,
    text: value === 0 ? 'Same as the period before' : `${Math.abs(value)} ${value > 0 ? 'more' : 'fewer'} than before`,
  })

  return (
    <div className="space-y-4">
      <NextStep repositories={repositories} workflows={workflows} />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat label="Repositories" value={String(repositories.length)} icon={FolderGit2} tint="violet" note="Connected to agents" to="/app/repositories" />
        <Stat label="Active workflows" value={String(active)} icon={Rocket} tint="electric" note={`${pending.length} waiting for you`} to="/app/workflows" />
        <Stat label="Completed tasks" value={String(current.completed)} icon={CircleCheckBig} tint="passed" change={compare(current.completed - previous.completed, true)} />
        <Stat label="Failed executions" value={String(current.failed)} icon={CircleX} tint="failed" change={compare(current.failed - previous.failed, false)} />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <ChartCard
          className="xl:col-span-2"
          title="Agent activity"
          note={range === '90' ? 'Finished workflows per week' : 'Finished workflows per day'}
          series={ACTIVITY}
          rows={rows}
          rowLabel={({ day }) => formatDate(day)}
          value={(row, key) => String(row[key as 'completed'])}
        >
          <StackedBars rows={rows.map((row) => ({ ...row }))} series={ACTIVITY} format={String} />
        </ChartCard>
        <Panel>
          <PanelHeader title="Pending approvals">{more('/app/approvals', 'View all')}</PanelHeader>
          {pending.length === 0 && <p className="text-muted">Nothing is waiting for you.</p>}
          <ul className="space-y-3">
            {pending.slice(0, 3).map((workflow) => (
              <li key={workflow.id}>
                <Link to={`/app/approvals/${workflow.id}`} className="block rounded-lg border border-line bg-raised/40 p-3.5 transition-colors hover:border-line-strong/60 hover:bg-raised">
                  <span className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">{workflow.title}</span>
                    <RiskBadge level={assessRisk(workflow).level} />
                  </span>
                  <span className="mt-1 block text-sm text-muted">{assessRisk(workflow).reasons[0]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-3">
        <Panel className="p-0 xl:col-span-2">
          <div className="px-5 pt-5">
            <PanelHeader title="Recent workflows">{more('/app/workflows', 'View all')}</PanelHeader>
          </div>
          <ul className="divide-y divide-line border-t border-line">
            {workflows.slice(0, 5).map((workflow) => (
              <WorkflowRow key={workflow.id} workflow={workflow} />
            ))}
          </ul>
        </Panel>
        <div className="space-y-4">
          <Panel>
            <PanelHeader title="Execution statistics">{more('/app/analytics', 'Analytics')}</PanelHeader>
            <dl className="space-y-3 text-sm">
              {[
                ['Success rate', `${current.successRate.toFixed(1)}%`],
                ['Average agent time', `${current.minutes.toFixed(1)} min`],
                ['Tokens used', formatCompact(current.tokens)],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="text-muted">{label}</dt>
                  <dd className="font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
          </Panel>
          <Panel>
            <PanelHeader title="Recent repositories">{more('/app/repositories', 'View all')}</PanelHeader>
            <ul className="space-y-1">
              {repositories.slice(0, 3).map(({ id, name, index }) => (
                <li key={id}>
                  <Link to={`/app/repositories/${id}`} className="-mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-2 text-sm hover:bg-raised/60">
                    <span className="truncate font-medium">{name}</span>
                    <span className="shrink-0 text-muted">{index.status === 'indexing' ? 'Indexing' : `Indexed ${formatAgo(index.at, now)}`}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  )
}
