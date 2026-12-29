import { ArrowRight, BookOpen, Check, ChevronDown, Compass } from 'lucide-react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button, ButtonLink } from '@/components/ui/button'
import { PageHeading } from '@/components/ui/panel'
import { ProgressRing } from '@/components/ui/progress-ring'
import { StageExplorer } from '@/features/guide/stage-explorer'
import { useGettingStarted } from '@/hooks/use-getting-started'
import { useUi } from '@/stores/ui'
import { cn } from '@/utils/cn'
import { TONES } from '@/utils/tones'

const STATUS: [feature: string, isReady: boolean][] = [
  ['Accounts, organizations, members and roles', true],
  ['Connecting public GitHub repositories, with files, commits, branches and pull requests', true],
  ['Creating, following and cancelling tasks', true],
  ['Notifications, activity and settings', true],
  ['Agents that specify, explore, plan and write the change', true],
  ['Agents that test and review the change (Python projects)', true],
  ['Approving a change and opening the pull request', true],
  ['Splitting a whole project or its documents into tasks', true],
  ['Private repositories', false],
]

const QUESTIONS = [
  ['Why does my task stay in the queue?', 'Agents work on one task at a time, so it may wait for another one. If nothing else is running, open the task and press Start now.'],
  ['Can CodeWeave change my code?', 'Only after you approve. Then it opens a pull request on a new branch, and you decide whether to merge it. In an empty repository it first adds a README, because GitHub needs one commit to compare with.'],
  ['What makes a good task?', 'Say what should happen, how you would check it, and what must not be touched. One clear change per task works better than a long list.'],
  ['How do I build a whole project?', 'Open Project plan, describe the project or add its documents, and check the suggested tasks. They then run one at a time. The next one starts after you merge the pull request before it.'],
  ['Who can do what?', 'Viewers can look around. Members can create and cancel tasks. Admins also connect repositories, manage members and change settings. Owners can do everything.'],
  ['Why does GitHub sometimes refuse a request?', 'GitHub allows 60 requests an hour without a key. The message tells you when to try again. Whoever runs the server can add a GITHUB_TOKEN to raise the limit.'],
]

export function GuidePage() {
  const startTour = useUi((state) => state.setTourOpen)
  return (
    <>
      <PageHeading icon={BookOpen} tone={TONES.teal} title="Guide" note="Set up your workspace, see how the agents work together, and find quick answers.">
        <Button onClick={() => startTour(true)}>
          <Compass aria-hidden />
          Take the tour
        </Button>
      </PageHeading>
      <div className="space-y-14">
        <FirstSteps />
        <section aria-labelledby="stages">
          <h2 id="stages" className="text-xl font-semibold tracking-tight">
            How a task becomes a pull request
          </h2>
          <p className="mt-1 mb-5 max-w-prose text-muted">Ten stages, and each has one job. Choose any of them to see what it does.</p>
          <StageExplorer />
        </section>
        <section aria-labelledby="questions" className="grid gap-x-12 gap-y-10 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <div>
            <h2 id="questions" className="mb-3 text-xl font-semibold tracking-tight">
              Quick answers
            </h2>
            {QUESTIONS.map(([question, answer]) => (
              <details key={question} className="group border-b border-line">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-lg py-4 font-medium transition-colors hover:text-thread">
                  {question}
                  <ChevronDown className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
                </summary>
                <p className="max-w-prose pb-5 text-muted">{answer}</p>
              </details>
            ))}
          </div>
          <div>
            <h2 className="mb-3 text-xl font-semibold tracking-tight">What works today</h2>
            <ul className="divide-y divide-line">
              {STATUS.map(([feature, isReady]) => (
                <li key={feature} className="flex items-start justify-between gap-4 py-3 text-sm">
                  <span className={isReady ? undefined : 'text-muted'}>{feature}</span>
                  <Badge tone={isReady ? 'passed' : 'neutral'}>{isReady ? 'Ready' : 'Coming'}</Badge>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </>
  )
}

function FirstSteps() {
  const { steps, done } = useGettingStarted()
  const [picked, setPicked] = useState<number | null>(null)
  const next = steps.findIndex(({ isDone }) => !isDone)
  const open = picked ?? next

  return (
    <section aria-labelledby="first-steps" className="overflow-hidden rounded-2xl border border-line bg-surface lit md:grid md:grid-cols-[17rem_minmax(0,1fr)]">
      <div className="flex items-center gap-5 border-line p-6 max-md:border-b md:flex-col md:items-start md:justify-between md:border-r md:p-7">
        <ProgressRing value={done / steps.length} className="size-20 text-xl">
          {done}/{steps.length}
        </ProgressRing>
        <div>
          <h2 id="first-steps" className="text-xl font-semibold tracking-tight">
            {done === steps.length ? 'You are all set' : 'Your first steps'}
          </h2>
          <p className="mt-1 text-sm text-muted">{done === steps.length ? 'Your workspace is ready for the agents.' : 'These tick themselves off as you go.'}</p>
        </div>
      </div>
      <ol className="divide-y divide-line">
        {steps.map(({ title, text, action, to, isDone }, index) => {
          const isOpen = index === open
          return (
            <li key={title}>
              <button type="button" aria-expanded={isOpen} onClick={() => setPicked(isOpen ? -1 : index)} className="flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-raised/50 md:px-6">
                <span className={cn('grid size-7 shrink-0 place-content-center rounded-full text-sm', isDone ? 'bg-passed/15 text-passed' : 'border border-line-strong text-muted')}>
                  {isDone ? <Check className="size-4" strokeWidth={2.5} aria-label="Done" /> : index + 1}
                </span>
                <span className={cn('grow font-medium', isDone && 'text-muted')}>{title}</span>
                <ChevronDown className={cn('size-4 text-muted transition-transform', isOpen && 'rotate-180')} aria-hidden />
              </button>
              {isOpen && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} transition={{ duration: 0.22 }} className="overflow-hidden">
                  <div className="pr-6 pb-5 pl-16 md:pl-17">
                    <p className="max-w-prose text-sm text-muted">{text}</p>
                    <ButtonLink variant={isDone ? 'outline' : 'primary'} className="mt-4">
                      <Link to={to}>
                        {action}
                        <ArrowRight aria-hidden />
                      </Link>
                    </ButtonLink>
                  </div>
                </motion.div>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
