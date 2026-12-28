import { ArrowRight, Check, X } from 'lucide-react'
import { Link } from 'react-router'
import { Button, ButtonLink } from '@/components/ui/button'
import { useUi } from '@/stores/ui'
import type { Repository, Workflow } from '@/types/workspace'
import { cn } from '@/utils/cn'
import { STAGES } from '@/utils/stages'
import { assessRisk, focusStage } from '@/utils/workflow'

interface Suggestion {
  title: string
  text: string
  action: string
  to: string
}

/** Picks the one thing that is most useful to do now. */
function suggest(repositories: Repository[], workflows: Workflow[]): Suggestion {
  if (repositories.length === 0) {
    return { title: 'Connect your first repository', text: 'Agents need code to work on. Connecting takes about a minute.', action: 'Connect repository', to: '/app/repositories/connect' }
  }
  const pending = workflows.filter(({ status }) => status === 'awaiting_approval')
  const [first] = pending
  if (first) {
    return {
      title: `“${first.title}” is waiting for your approval`,
      text: `${assessRisk(first).reasons[0]}. ${pending.length > 1 ? `${pending.length - 1} more after this one.` : 'Read the change, then decide.'}`,
      action: 'Review and decide',
      to: `/app/approvals/${first.id}`,
    }
  }
  const running = workflows.find(({ status }) => status === 'running')
  if (running) {
    return { title: `Agents are working on “${running.title}”`, text: `Current stage: ${STAGES[focusStage(running)].label.toLowerCase()}. You will be asked before anything is published.`, action: 'Watch live', to: `/app/workflows/${running.id}` }
  }
  return { title: 'Give your agents something to do', text: 'Describe a change in plain words. The agents plan it, write it and test it.', action: 'Create AI Task', to: '/app/tasks/new' }
}

const STEPS = ['Connect a repository', 'Describe a task', 'Watch the agents work', 'Approve the result']

export function NextStep({ repositories, workflows }: { repositories: Repository[]; workflows: Workflow[] }) {
  const isGuideHidden = useUi((state) => state.isGuideHidden)
  const setGuideHidden = useUi((state) => state.setGuideHidden)
  const { title, text, action, to } = suggest(repositories, workflows)
  const hasPending = workflows.some(({ status }) => status === 'awaiting_approval')
  const current = repositories.length === 0 ? 0 : hasPending ? 3 : workflows.some(({ status }) => status === 'running') ? 2 : 1

  return (
    <section aria-labelledby="next-step" className="overflow-hidden rounded-xl border border-violet/40 bg-surface bg-[linear-gradient(100deg,rgb(124_58_237/0.22),rgb(76_157_255/0.07)_60%,transparent)]">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 p-5 md:p-6">
        <div className="min-w-0 basis-96 grow">
          <p className="text-sm text-thread">Your next step</p>
          <h2 id="next-step" className="mt-1 text-xl font-semibold">
            {title}
          </h2>
          <p className="mt-1 text-muted">{text}</p>
        </div>
        <ButtonLink size="lg">
          <Link to={to}>
            {action}
            <ArrowRight aria-hidden />
          </Link>
        </ButtonLink>
      </div>
      {!isGuideHidden && (
        <div className="flex items-center gap-3 border-t border-violet/25 px-5 py-3 md:px-6">
          <ol aria-label="How CodeWeave works" className="flex grow flex-wrap gap-x-8 gap-y-2 text-sm">
            {STEPS.map((step, index) => (
              <li key={step} aria-current={index === current ? 'step' : undefined} className={cn('flex items-center gap-2', index === current ? 'font-medium text-ink' : 'text-muted')}>
                <span className={cn('grid size-5 place-content-center rounded-full text-xs', index < current ? 'bg-passed text-canvas' : index === current ? 'bg-violet-deep text-white' : 'border border-line-strong')}>
                  {index < current ? <Check className="size-3" strokeWidth={3} aria-label="Done" /> : index + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
          <Button variant="ghost" size="icon" className="-mr-2 size-8" aria-label="Hide these steps" onClick={() => setGuideHidden(true)}>
            <X aria-hidden />
          </Button>
        </div>
      )}
    </section>
  )
}
