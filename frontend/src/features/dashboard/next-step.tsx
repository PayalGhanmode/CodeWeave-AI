import { ArrowRight, Check, X } from 'lucide-react'
import { Link } from 'react-router'
import { RiskBadge } from '@/components/ui/badge'
import { Button, ButtonLink } from '@/components/ui/button'
import { LineCounts } from '@/features/review/change-browser'
import { useUi } from '@/stores/ui'
import type { Repository, Workflow } from '@/types/workspace'
import { cn } from '@/utils/cn'
import { plural } from '@/utils/format'
import { STAGES } from '@/utils/stages'
import { assessRisk, changeTotals, focusStage } from '@/utils/workflow'

interface Suggestion {
  title: string
  text: string
  action: string
  to: string
  /** Set when the step is a decision about a finished change. */
  change?: Workflow
}

/** Picks the one thing that is most useful to do now. */
function suggest(repositories: Repository[], workflows: Workflow[]): Suggestion {
  if (repositories.length === 0) {
    return { title: 'Connect your first repository', text: 'Agents need code to work on. Connecting takes about a minute.', action: 'Connect repository', to: '/app/repositories/connect' }
  }
  const first = workflows.find(({ status }) => status === 'awaiting_approval')
  if (first) {
    return { title: `“${first.title}” is waiting for your approval`, text: `${assessRisk(first).reasons[0]}.`, action: 'Review and decide', to: `/app/approvals/${first.id}`, change: first }
  }
  const running = workflows.find(({ status }) => status === 'running')
  if (running) {
    return { title: `Agents are working on “${running.title}”`, text: `Now: ${STAGES[focusStage(running)].label.toLowerCase()}. You will be asked before anything is published.`, action: 'Watch live', to: `/app/workflows/${running.id}` }
  }
  return { title: 'Give your agents something to do', text: 'Describe a change in plain words. The agents plan it, write it and test it.', action: 'Create AI Task', to: '/app/tasks/new' }
}

export function NextStep({ repositories, workflows }: { repositories: Repository[]; workflows: Workflow[] }) {
  const isGuideHidden = useUi((state) => state.isGuideHidden)
  const { title, text, action, to, change } = suggest(repositories, workflows)

  return (
    <section aria-labelledby="next-step" className="relative overflow-hidden rounded-xl border border-line bg-surface lit">
      <div aria-hidden className="pointer-events-none absolute -top-40 -right-20 h-80 w-[36rem] rounded-full bg-[radial-gradient(closest-side,rgb(124_88_255/0.2),transparent)]" />
      <div className="relative flex flex-wrap items-center justify-between gap-x-10 gap-y-5 px-5 py-5 md:px-6">
        <div className="min-w-0 basis-96 grow">
          <p className="text-sm text-muted">Your next step</p>
          <h2 id="next-step" className="mt-1 text-xl font-semibold tracking-tight">
            {title}
          </h2>
          <p className="mt-1 text-sm text-muted">{text}</p>
          {change && (
            <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
              <RiskBadge level={assessRisk(change).level} />
              <span>{plural(change.results.changes.length, 'file')}</span>
              <LineCounts {...changeTotals(change)} />
              <span>
                {change.results.tests.filter(({ status }) => status === 'passed').length} of {change.results.tests.length} tests pass
              </span>
              <span>Quality score {change.results.score}</span>
            </p>
          )}
        </div>
        <ButtonLink size="lg">
          <Link to={to}>
            {action}
            <ArrowRight aria-hidden />
          </Link>
        </ButtonLink>
      </div>
      {!isGuideHidden && <Guide repositories={repositories} workflows={workflows} />}
    </section>
  )
}

const STEPS = ['Connect a repository', 'Describe a task', 'Watch the agents work', 'Approve the result']

function Guide({ repositories, workflows }: { repositories: Repository[]; workflows: Workflow[] }) {
  const hide = useUi((state) => state.setGuideHidden)
  const has = (status: Workflow['status']) => workflows.some((workflow) => workflow.status === status)
  const current = repositories.length === 0 ? 0 : has('awaiting_approval') ? 3 : has('running') ? 2 : 1
  return (
    <div className="relative flex items-center gap-3 border-t border-line px-5 py-2.5 md:px-6">
      <ol aria-label="How CodeWeave works" className="flex grow flex-wrap gap-x-7 gap-y-2 text-sm">
        {STEPS.map((step, index) => (
          <li key={step} aria-current={index === current ? 'step' : undefined} className={cn('flex items-center gap-2', index === current ? 'font-medium' : 'text-muted')}>
            <span className={cn('grid size-4.5 place-content-center rounded-full text-[0.6875rem]', index < current ? 'bg-violet/25 text-thread' : index === current ? 'bg-ink font-semibold text-canvas' : 'border border-line-strong')}>
              {index < current ? <Check className="size-3" strokeWidth={3} aria-label="Done" /> : index + 1}
            </span>
            {step}
          </li>
        ))}
      </ol>
      <Button variant="ghost" size="icon" className="-mr-2 size-8" aria-label="Hide these steps" onClick={() => hide(true)}>
        <X aria-hidden />
      </Button>
    </div>
  )
}
