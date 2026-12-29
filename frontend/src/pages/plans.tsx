import { ArrowLeft, FileText, FolderGit2, LockKeyhole, Map as MapIcon, Plus } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { Alert } from '@/components/ui/alert'
import { Button, ButtonLink } from '@/components/ui/button'
import { Progress } from '@/components/ui/controls'
import { PageHeading, Panel } from '@/components/ui/panel'
import { EmptyState, QueryView, Skeleton } from '@/components/ui/states'
import { DeletePlan } from '@/features/plans/delete-plan'
import { PlanBadge } from '@/features/plans/plan-badge'
import { PlanForm } from '@/features/plans/plan-form'
import { PlanSteps } from '@/features/plans/plan-steps'
import { TaskEditor } from '@/features/plans/task-editor'
import { useNow } from '@/hooks/use-now'
import { useAccess, useAction, usePlan, usePlans, useRepositories } from '@/hooks/use-workspace'
import { startPlan, writePlanAgain } from '@/services/plans'
import { useSession } from '@/stores/session'
import type { Plan } from '@/types/plans'
import { formatAgo, plural } from '@/utils/format'
import { TONES } from '@/utils/tones'

const HOW = [
  ['Describe your project', 'In your own words, or with the documents you already have.'],
  ['Check the tasks', 'AI suggests small tasks in the right order. Change what you like.'],
  ['Approve one at a time', 'The next task starts after you merge the one before it.'],
]

const countFinished = ({ tasks }: Plan) => tasks.filter(({ status }) => status === 'done' || status === 'skipped').length

function NewPlanLink() {
  return (
    <ButtonLink>
      <Link to="/app/plans/new">
        <Plus aria-hidden />
        New plan
      </Link>
    </ButtonLink>
  )
}

export function PlansPage() {
  const now = useNow()
  const { canWork } = useAccess()
  const query = usePlans()
  return (
    <>
      <PageHeading icon={MapIcon} tone={TONES.blue} title="Project plan" note="Turn a whole project into small tasks that the agents build one after the other.">
        {canWork && Boolean(query.data?.length) && <NewPlanLink />}
      </PageHeading>
      <QueryView query={query}>
        {(plans) =>
          plans.length === 0 ? (
            <div className="space-y-4">
              <EmptyState icon={MapIcon} tone={TONES.blue} title="Start with your whole idea" text="You do not have to write the tasks yourself.">
                {canWork && <NewPlanLink />}
              </EmptyState>
              <How />
            </div>
          ) : (
            <ul className="space-y-3">
              {plans.map((plan) => (
                <li key={plan.id}>
                  <Link to={`/app/plans/${plan.id}`} className="block rounded-xl border border-line bg-surface p-5 transition-colors hover:border-violet/50">
                    <span className="flex flex-wrap items-center gap-3">
                      <span className="font-semibold">{plan.name}</span>
                      <PlanBadge plan={plan} />
                    </span>
                    {plan.summary && <span className="mt-1 block max-w-prose text-sm text-muted">{plan.summary}</span>}
                    <span className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                      <span className="font-mono">{plan.repositoryName}</span>
                      {plan.tasks.length > 0 && <span>{`${countFinished(plan)} of ${plural(plan.tasks.length, 'task')} done`}</span>}
                      <span>{formatAgo(plan.createdAt, now)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )
        }
      </QueryView>
    </>
  )
}

function How() {
  return (
    <ol className="grid gap-4 md:grid-cols-3">
      {HOW.map(([title, text], index) => (
        <li key={title} className="rounded-xl border border-line bg-surface p-5 lit">
          <span aria-hidden className="grid size-8 place-content-center rounded-lg bg-violet/16 text-sm font-semibold text-thread">
            {index + 1}
          </span>
          <h2 className="mt-3 font-semibold">{title}</h2>
          <p className="mt-1 text-sm text-muted">{text}</p>
        </li>
      ))}
    </ol>
  )
}

function BackLink() {
  return (
    <Link to="/app/plans" className="mb-4 inline-flex items-center gap-2 text-sm text-muted hover:text-ink">
      <ArrowLeft className="size-4" aria-hidden />
      All plans
    </Link>
  )
}

export function NewPlanPage() {
  const { canWork } = useAccess()
  return (
    <>
      <BackLink />
      <PageHeading icon={MapIcon} tone={TONES.blue} title="New project plan" note="You check the suggested tasks before anything starts." />
      <QueryView query={useRepositories()}>
        {(repositories) =>
          !canWork ? (
            <EmptyState icon={LockKeyhole} title="Viewers cannot create plans" text="Ask an owner or admin to change your role." />
          ) : repositories.length > 0 ? (
            <Panel className="max-w-3xl">
              <PlanForm repositories={repositories} />
            </Panel>
          ) : (
            <EmptyState icon={FolderGit2} title="Connect a repository first" text="The agents need a place for the code. An empty repository is fine.">
              <ButtonLink>
                <Link to="/app/repositories/connect">Connect repository</Link>
              </ButtonLink>
            </EmptyState>
          )
        }
      </QueryView>
    </>
  )
}

export function PlanPage() {
  const { planId = '' } = useParams()
  return (
    <>
      <BackLink />
      <QueryView query={usePlan(planId)}>{(plan) => <PlanDetail plan={plan} />}</QueryView>
    </>
  )
}

function PlanDetail({ plan }: { plan: Plan }) {
  const { canWork, canManage } = useAccess()
  const userId = useSession(({ user }) => user?.id)
  const canEdit = canManage || (canWork && plan.createdById === userId)
  return (
    <>
      <PageHeading title={plan.name} note={plan.summary || undefined}>
        <PlanBadge plan={plan} />
        {canEdit && <DeletePlan plan={plan} />}
      </PageHeading>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0">
          <PlanBody plan={plan} canEdit={canEdit} />
        </div>
        <Panel className="text-sm">
          <h2 className="font-semibold">Your project</h2>
          <p className="mt-2 font-mono text-xs text-muted">{plan.repositoryName}</p>
          {plan.description && <p className="mt-3 max-h-72 overflow-y-auto whitespace-pre-wrap text-muted">{plan.description}</p>}
          {plan.documents.length > 0 && (
            <ul className="mt-3 space-y-1.5">
              {plan.documents.map((name, index) => (
                <li key={`${name}-${index}`} className="flex items-center gap-2 text-muted">
                  <FileText className="size-4 shrink-0 text-thread" aria-hidden />
                  <span className="min-w-0 truncate">{name}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  )
}

function PlanBody({ plan, canEdit }: { plan: Plan; canEdit: boolean }) {
  const start = useAction(startPlan, 'The first task was created')
  const write = useAction(writePlanAgain)

  if (plan.status === 'writing') {
    return (
      <Panel>
        <h2 className="font-semibold">Reading your project</h2>
        <p className="mt-1 mb-5 text-sm text-muted">This usually takes less than a minute. You can leave this page.</p>
        <Skeleton rows={4} />
      </Panel>
    )
  }
  if (plan.status === 'failed') {
    return (
      <Alert>
        <p className="font-medium">The tasks could not be written</p>
        <p className="mt-1 text-muted">{plan.error}</p>
        {canEdit && (
          <Button size="sm" className="mt-3" isLoading={write.isPending} onClick={() => write.mutate(plan.id)}>
            Try again
          </Button>
        )}
      </Alert>
    )
  }
  if (plan.status === 'ready') {
    return (
      <>
        <Panel className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 basis-72 grow">
            <h2 className="font-semibold">Check these {plural(plan.tasks.length, 'task')}</h2>
            <p className="mt-0.5 text-sm text-muted">Nothing has started. They run in this order, one at a time, and each change needs your approval.</p>
          </div>
          {canEdit && (
            <Button disabled={plan.tasks.length === 0} isLoading={start.isPending} onClick={() => start.mutate(plan.id)}>
              Create tasks and start
            </Button>
          )}
        </Panel>
        <TaskEditor plan={plan} canEdit={canEdit} />
      </>
    )
  }
  const finished = countFinished(plan)
  return (
    <div className="space-y-4">
      <Panel>
        <h2 className="mb-3 font-semibold">{plan.status === 'completed' ? 'Every task is done' : `${finished} of ${plural(plan.tasks.length, 'task')} done`}</h2>
        <Progress value={finished / Math.max(plan.tasks.length, 1)} label="Plan progress" />
      </Panel>
      {plan.error && (
        <Alert>
          <p>{plan.error}</p>
          <p className="mt-1 text-muted">CodeWeave tries again every minute.</p>
        </Alert>
      )}
      <PlanSteps plan={plan} canEdit={canEdit} />
    </div>
  )
}
