import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Panel, PanelHeader } from '@/components/ui/panel'
import { ActivityFeed } from '@/features/workflows/activity-feed'
import { StageDetail } from '@/features/workflows/stage-detail'
import { StageTimeline } from '@/features/workflows/stage-timeline'
import { useCurrentWorkflow } from '@/pages/workflow/layout'
import type { StageKey } from '@/types/workspace'
import { focusStage, getStage } from '@/utils/workflow'

export function LiveWorkspacePage() {
  const workflow = useCurrentWorkflow()
  // Follows the active agent until the user picks a stage.
  const [picked, setPicked] = useState<StageKey | null>(null)
  const selected = picked ?? focusStage(workflow)
  const isRunning = workflow.status === 'running'

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[19rem_minmax(0,1fr)] xl:grid-cols-[19rem_minmax(0,1fr)_19rem]">
      <Panel>
        <PanelHeader title="Agent workflow">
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
