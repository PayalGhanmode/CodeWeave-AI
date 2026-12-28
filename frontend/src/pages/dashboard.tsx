import { ArrowRight, CircleCheck, CircleDot, FolderGit2, Hourglass, ListChecks } from 'lucide-react'
import { Link } from 'react-router'
import { IconTile } from '@/components/ui/icon-tile'
import { MetricStrip } from '@/components/ui/metric-strip'
import { Panel, PanelHeader } from '@/components/ui/panel'
import { QueryView } from '@/components/ui/states'
import { ConnectPrompt, TaskComposer } from '@/features/dashboard/composer'
import { LiveRun } from '@/features/dashboard/live-run'
import { TeamActivity } from '@/features/dashboard/team-activity'
import { CommitChart } from '@/features/repositories/commit-chart'
import { StageExplorer } from '@/features/guide/stage-explorer'
import { Ribbon } from '@/features/landing/ribbon'
import { WorkflowRow } from '@/features/workflows/workflow-row'
import { useNow } from '@/hooks/use-now'
import { useAccess, useActivity, useRepositories, useWorkflows } from '@/hooks/use-workspace'
import { useSession } from '@/stores/session'
import type { Repository, Workflow } from '@/types/workspace'
import { TONES } from '@/utils/tones'

const more = (to: string, label: string) => (
  <Link to={to} className="text-sm text-muted underline-offset-4 hover:text-ink hover:underline">
    {label}
  </Link>
)

function greeting(now: number) {
  const hour = new Date(now).getHours()
  return hour < 5 ? 'Hello' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
}

export function DashboardPage() {
  const now = useNow()
  const firstName = useSession((state) => state.user?.name.split(' ')[0])
  const repositories = useRepositories()
  const workflows = useWorkflows()
  return (
    <QueryView query={repositories}>
      {(repositoryList) => (
        <QueryView query={workflows}>
          {(workflowList) => <Overview title={`${greeting(now)}, ${firstName}`} repositories={repositoryList} workflows={workflowList} />}
        </QueryView>
      )}
    </QueryView>
  )
}

function Overview({ title, repositories, workflows }: { title: string; repositories: Repository[]; workflows: Workflow[] }) {
  const { canManage, canWork } = useAccess()
  const isNew = repositories.length === 0
  const waiting = workflows.filter(({ status }) => status === 'awaiting_approval')
  return (
    <>
      <section className="hero relative mb-4 overflow-clip rounded-3xl border border-violet/30 p-4 md:p-8">
        <Ribbon className="pointer-events-none absolute -top-28 -right-40 w-[52rem] opacity-80 max-md:-right-80 max-md:opacity-40" />
        <div className="relative">
          <h1 className="text-3xl font-semibold tracking-tight md:text-5xl md:tracking-[-0.03em]">{title}</h1>
          <p className="mt-2 mb-7 text-lg text-[#cfc8f5]">
            {isNew ? (canManage ? 'Which repository should your agents work on?' : 'An admin has to connect a repository first.') : canWork ? 'What should your agents change next?' : 'Here is what your team is working on.'}
          </p>
          {isNew ? canManage && <ConnectPrompt /> : <TaskComposer repositories={repositories} />}
        </div>
      </section>
      <div className="space-y-4">
        {waiting[0] && (
          <Link to="/app/approvals" className="flex items-center gap-3 rounded-xl border border-waiting/40 bg-waiting/8 px-5 py-4 transition-colors hover:bg-waiting/12">
            <span className="grow">
              <span className="font-medium">“{waiting[0].title}” is waiting for your approval</span>
              {waiting.length > 1 && <span className="text-muted"> and {waiting.length - 1} more</span>}
            </span>
            <ArrowRight className="size-4 text-waiting" aria-hidden />
          </Link>
        )}
        {workflows
          .filter(({ status }) => status === 'running')
          .map((workflow) => (
            <LiveRun key={workflow.id} workflow={workflow} />
          ))}
        {isNew && (
          <section aria-labelledby="how" className="pt-6">
            <h2 id="how" className="mb-4 text-xl font-semibold tracking-tight">
              What happens to a task
            </h2>
            <StageExplorer />
          </section>
        )}
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="min-w-0 space-y-4">
            <RecentTasks workflows={workflows} isNew={isNew} />
            {!isNew && <Numbers repositories={repositories} workflows={workflows} />}
          </div>
          <RecentActivity />
        </div>
      </div>
    </>
  )
}

function RecentTasks({ workflows, isNew }: { workflows: Workflow[]; isNew: boolean }) {
  return (
    <Panel className="overflow-hidden p-0">
      <div className="px-4 pt-4">
        <PanelHeader title="Recent tasks">{workflows.length > 0 && more('/app/workflows', 'View all')}</PanelHeader>
      </div>
      {workflows.length > 0 ? (
        <ul className="divide-y divide-line border-t border-line">
          {workflows.slice(0, 5).map((workflow) => (
            <WorkflowRow key={workflow.id} workflow={workflow} />
          ))}
        </ul>
      ) : (
        <div className="flex items-center gap-4 border-t border-line px-5 py-8">
          <IconTile icon={ListChecks} tone={TONES.orange} />
          <p className="text-sm text-muted">
            {isNew ? 'Your tasks appear here once a repository is connected. ' : 'No tasks yet. Describe your first change above. '}
            <Link to="/app/guide" className="text-thread underline-offset-4 hover:underline">
              See how it works
            </Link>
          </p>
        </div>
      )}
    </Panel>
  )
}

function Numbers({ repositories, workflows }: { repositories: Repository[]; workflows: Workflow[] }) {
  const now = useNow(60 * 60_000)
  const count = (status: Workflow['status']) => workflows.filter((workflow) => workflow.status === status).length
  return (
    <>
      <MetricStrip
        className="md:grid-cols-4"
        metrics={[
          { icon: FolderGit2, tone: TONES.cyan, label: 'Repositories', value: repositories.length, note: 'Connected', to: '/app/repositories' },
          { icon: Hourglass, tone: TONES.gold, label: 'In the queue', value: count('queued'), note: 'Tasks', to: '/app/workflows?status=queued' },
          { icon: CircleCheck, tone: TONES.green, label: 'Completed', value: count('completed'), note: 'Tasks', to: '/app/workflows?status=completed' },
          { icon: CircleDot, tone: TONES.pink, label: 'Open on GitHub', value: repositories.reduce((sum, { openIssues }) => sum + openIssues, 0), note: 'Issues and pull requests' },
        ]}
      />
      <CommitChart repositories={repositories} days={30} now={now} />
    </>
  )
}

function RecentActivity() {
  return (
    <Panel className="p-4">
      <PanelHeader title="Activity" />
      <div className="-mx-2 max-h-[34rem] overflow-y-auto" tabIndex={0} role="region" aria-label="Recent activity">
        <QueryView query={useActivity()}>{(entries) => <TeamActivity entries={entries} />}</QueryView>
      </div>
    </Panel>
  )
}
