import { ArrowRight, CircleCheck, CircleX, ExternalLink, FileDiff, Hourglass, UserCheck, type LucideIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Button, ButtonLink } from '@/components/ui/button'
import { IconTile, toneStyle } from '@/components/ui/icon-tile'
import { Panel, PanelHeader } from '@/components/ui/panel'
import { ActivityFeed } from '@/features/workflows/activity-feed'
import { StageDetail } from '@/features/workflows/stage-detail'
import { StageTimeline } from '@/features/workflows/stage-timeline'
import { Weave } from '@/features/workflows/weave'
import { useAccess, useAction } from '@/hooks/use-workspace'
import { useCurrentWorkflow } from '@/pages/workflow/layout'
import { startWorkflow } from '@/services/workspace'
import type { StageKey, Workflow } from '@/types/workspace'
import { TONES, type Tone } from '@/utils/tones'
import { focusStage, getStage, hasStarted } from '@/utils/workflow'

export function LiveWorkspacePage() {
  const workflow = useCurrentWorkflow()
  // Follows the active agent until the user picks a stage.
  const [picked, setPicked] = useState<StageKey | null>(null)
  const selected = picked ?? focusStage(workflow)
  const isRunning = workflow.status === 'running'

  if (!hasStarted(workflow)) return <Preview workflow={workflow} selected={selected} onSelect={setPicked} />

  return (
    <div className="space-y-4">
      <Outcome workflow={workflow} />
      <div className="grid items-start gap-4 lg:grid-cols-[19rem_minmax(0,1fr)] xl:grid-cols-[19rem_minmax(0,1fr)_19rem]">
        <Panel>
          <PanelHeader title="Stages">
            {picked && isRunning && (
              <Button variant="ghost" size="sm" className="-my-1.5" onClick={() => setPicked(null)}>
                Follow live
              </Button>
            )}
          </PanelHeader>
          <StageTimeline workflow={workflow} selected={selected} onSelect={setPicked} />
        </Panel>
        <StageDetail workflow={workflow} stage={getStage(workflow, selected)} />
        <Panel className="lg:col-span-2 xl:col-span-1">
          <PanelHeader title={isRunning ? 'Live activity' : 'Activity'}>
            {isRunning && (
              <span className="flex items-center gap-2 text-xs text-passed">
                <span className="size-2 animate-pulse rounded-full bg-passed" />
                Live
              </span>
            )}
          </PanelHeader>
          <div className="max-h-[36rem] overflow-y-auto pr-1" tabIndex={0} role="region" aria-label="Activity, newest first">
            <ActivityFeed events={workflow.events} />
          </div>
        </Panel>
      </div>
    </div>
  )
}

function Banner({ icon, tone, title, text, children }: { icon: LucideIcon; tone: Tone; title: string; text: string; children: ReactNode }) {
  return (
    <div style={toneStyle(tone)} className="tint flex flex-wrap items-center gap-x-5 gap-y-4 rounded-2xl p-5 md:p-6">
      <IconTile icon={icon} tone={tone} size="lg" />
      <div className="min-w-0 basis-80 grow">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        <p className="mt-1 max-w-prose text-sm text-muted">{text}</p>
      </div>
      {children}
    </div>
  )
}

function StartButton({ workflow, label }: { workflow: Workflow; label: string }) {
  const { canWork } = useAccess()
  const start = useAction(startWorkflow)
  if (!canWork) return null
  return (
    <Button isLoading={start.isPending} onClick={() => start.mutate(workflow.id)}>
      {label}
    </Button>
  )
}

/** What the finished run means, and the one thing to do next. */
function Outcome({ workflow }: { workflow: Workflow }) {
  if (workflow.status === 'failed') {
    return (
      <Banner icon={CircleX} tone={TONES.coral} title="The agents could not finish" text={workflow.events.at(-1)?.text ?? 'Something went wrong.'}>
        <StartButton workflow={workflow} label="Try again" />
      </Banner>
    )
  }
  if (workflow.status === 'awaiting_approval') {
    return (
      <Banner icon={UserCheck} tone={TONES.gold} title="It is your turn" text="The agents are done. Read the change, the tests and the findings, then decide. Nothing is on GitHub yet.">
        <ButtonLink>
          <Link to={`/app/approvals/${workflow.id}`}>Review and decide</Link>
        </ButtonLink>
      </Banner>
    )
  }
  if (workflow.status === 'completed' && workflow.pullRequestUrl) {
    return (
      <Banner icon={CircleCheck} tone={TONES.green} title="The pull request is open" text="Merge it on GitHub to add the change to your project. Merge it before you start a task that builds on it.">
        <ButtonLink>
          <a href={workflow.pullRequestUrl} target="_blank" rel="noreferrer">
            Open on GitHub
            <ExternalLink className="size-4" aria-hidden />
          </a>
        </ButtonLink>
      </Banner>
    )
  }
  if (workflow.status !== 'drafted') return null
  return (
    <Banner icon={FileDiff} tone={TONES.violet} title="This change was never tested" text="It was made before the agents could test their work. Run the task again to get tests, a review and a pull request.">
      <StartButton workflow={workflow} label="Run again with tests" />
      <ButtonLink variant="outline">
        <Link to="changes">Read the change</Link>
      </ButtonLink>
    </Banner>
  )
}

/** Before any agent has worked, the page shows one thing: what will happen. */
function Preview({ workflow, selected, onSelect }: { workflow: Workflow; selected: StageKey; onSelect: (key: StageKey) => void }) {
  return (
    <div className="space-y-4">
      {workflow.status === 'queued' && (
        <Banner icon={Hourglass} tone={TONES.gold} title="Waiting in the queue" text="New tasks start by themselves within a few seconds. If this one does not, start it here.">
          <StartButton workflow={workflow} label="Start now" />
        </Banner>
      )}
      <Panel className="rounded-2xl px-1 pt-6 pb-10 sm:px-4">
        <div className="mb-6 px-4 sm:px-2">
          <h2 className="text-lg font-semibold tracking-tight">{workflow.finishedAt ? 'The path it would have taken' : 'The path to your pull request'}</h2>
          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted">
            Choose a stage to see what happens in it
            <ArrowRight className="size-3.5 rotate-90" aria-hidden />
          </p>
        </div>
        <Weave workflow={workflow} selected={selected} onSelect={onSelect} />
      </Panel>
      <StageDetail workflow={workflow} stage={getStage(workflow, selected)} />
    </div>
  )
}
