import { CircleCheck, CircleDashed, CircleDot, ExternalLink, SkipForward, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Button, ButtonLink } from '@/components/ui/button'
import { useAction } from '@/hooks/use-workspace'
import { retryPlanTask, skipPlanTask } from '@/services/plans'
import type { Plan, PlanTask } from '@/types/plans'
import { cn } from '@/utils/cn'

/** Follows a started plan. Only the current step says what to do. */
export function PlanSteps({ plan, canEdit }: { plan: Plan; canEdit: boolean }) {
  return (
    <ol className="space-y-3">
      {plan.tasks.map((task, index) => {
        const isCurrent = task.status === 'started'
        return (
          <li key={task.id} className={cn('flex gap-4 rounded-xl border bg-surface p-5', isCurrent ? 'border-violet/50 lit' : 'border-line')} aria-current={isCurrent ? 'step' : undefined}>
            <StepIcon task={task} />
            <div className="min-w-0 grow">
              <h3 className={cn('font-semibold', task.status === 'waiting' && 'text-muted')}>
                {index + 1}. {task.workflowId ? <Link to={`/app/workflows/${task.workflowId}`} className="underline-offset-4 hover:underline">{task.title}</Link> : task.title}
              </h3>
              {isCurrent ? <CurrentStep plan={plan} task={task} canEdit={canEdit} /> : <p className="mt-0.5 text-sm text-muted">{{ waiting: 'Starts after the task before it is merged', done: 'Merged', skipped: 'Skipped' }[task.status as 'waiting' | 'done' | 'skipped']}</p>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

function StepIcon({ task }: { task: PlanTask }) {
  const className = 'mt-0.5 size-5 shrink-0'
  if (task.status === 'done') return <CircleCheck className={cn(className, 'text-passed')} aria-hidden />
  if (task.status === 'skipped') return <SkipForward className={cn(className, 'text-muted')} aria-hidden />
  if (task.status === 'waiting') return <CircleDashed className={cn(className, 'text-muted')} aria-hidden />
  if (task.isStuck) return <TriangleAlert className={cn(className, 'text-waiting')} aria-hidden />
  return <CircleDot className={cn(className, 'text-thread')} aria-hidden />
}

function CurrentStep({ plan, task, canEdit }: { plan: Plan; task: PlanTask; canEdit: boolean }) {
  const retry = useAction(retryPlanTask, 'A new task was created')
  const skip = useAction(skipPlanTask, 'Step skipped')
  if (task.isStuck) {
    const reason = task.isClosed ? 'Its pull request was closed without merging.' : task.workflowId ? `This task was ${task.workflowStatus === 'failed' ? 'not finished' : task.workflowStatus}.` : 'This task was deleted.'
    return (
      <Next text={`${reason} Run it again, or go on without it. Later tasks may need its code.`}>
        {canEdit && (
          <>
            <Button size="sm" isLoading={retry.isPending} onClick={() => retry.mutate(plan.id)}>
              Run it again
            </Button>
            <Button size="sm" variant="outline" isLoading={skip.isPending} onClick={() => skip.mutate(plan.id)}>
              Skip it
            </Button>
          </>
        )}
      </Next>
    )
  }
  if (task.workflowStatus === 'awaiting_approval') {
    return (
      <Next text="The agents are done. Read the change and decide.">
        <ButtonLink size="sm">
          <Link to={`/app/approvals/${task.workflowId}`}>Review and decide</Link>
        </ButtonLink>
      </Next>
    )
  }
  if (task.workflowStatus === 'completed') {
    return (
      <Next text="Merge the pull request on GitHub. The next task then starts by itself within about a minute.">
        <ButtonLink size="sm">
          <a href={task.pullRequestUrl} target="_blank" rel="noreferrer">
            Open on GitHub
            <ExternalLink aria-hidden />
          </a>
        </ButtonLink>
      </Next>
    )
  }
  return (
    <Next text={task.workflowStatus === 'queued' ? 'Waiting for the agents to be free.' : 'The agents are working on it.'}>
      <ButtonLink size="sm" variant="outline">
        <Link to={`/app/workflows/${task.workflowId}`}>Watch the agents</Link>
      </ButtonLink>
    </Next>
  )
}

function Next({ text, children }: { text: string; children: ReactNode }) {
  return (
    <>
      <p className="mt-0.5 max-w-prose text-sm text-muted">{text}</p>
      <div className="mt-3 flex flex-wrap gap-2">{children}</div>
    </>
  )
}
