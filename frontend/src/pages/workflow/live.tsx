import { ArrowRight, BookOpen, Hourglass, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Button, ButtonLink } from '@/components/ui/button'
import { IconTile, toneStyle } from '@/components/ui/icon-tile'
import { Panel, PanelHeader } from '@/components/ui/panel'
import { ActivityFeed } from '@/features/workflows/activity-feed'
import { StageDetail } from '@/features/workflows/stage-detail'
import { StageTimeline } from '@/features/workflows/stage-timeline'
import { Weave } from '@/features/workflows/weave'
import { useCurrentWorkflow } from '@/pages/workflow/layout'
import type { StageKey, Workflow } from '@/types/workspace'
import { TONES } from '@/utils/tones'
import { focusStage, getStage, hasStarted } from '@/utils/workflow'

export function LiveWorkspacePage() {
  const workflow = useCurrentWorkflow()
  // Follows the active agent until the user picks a stage.
  const [picked, setPicked] = useState<StageKey | null>(null)
  const selected = picked ?? focusStage(workflow)
  const isRunning = workflow.status === 'running'

  if (!hasStarted(workflow)) return <Preview workflow={workflow} selected={selected} onSelect={setPicked} />

  return (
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
  )
}

/** Before any agent has worked, the page shows one thing: what will happen. */
function Preview({ workflow, selected, onSelect }: { workflow: Workflow; selected: StageKey; onSelect: (key: StageKey) => void }) {
  return (
    <div className="space-y-4">
      {workflow.status === 'queued' && (
        <div style={toneStyle(TONES.gold)} className="tint flex flex-wrap items-center gap-x-5 gap-y-4 rounded-2xl p-5 md:p-6">
          <IconTile icon={Hourglass} tone={TONES.gold} size="lg" />
          <div className="min-w-0 basis-80 grow">
            <h2 className="text-lg font-semibold tracking-tight">Waiting in the queue</h2>
            <p className="mt-1 max-w-prose text-sm text-muted">Your task is saved. The AI agents are not connected yet, so nothing is needed from you now.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ButtonLink variant="outline">
              <Link to="/app/guide">
                <BookOpen aria-hidden />
                Read the guide
              </Link>
            </ButtonLink>
            <ButtonLink>
              <Link to="/app/tasks/new">
                <Plus aria-hidden />
                Add another task
              </Link>
            </ButtonLink>
          </div>
        </div>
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
