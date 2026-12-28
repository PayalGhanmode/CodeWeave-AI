import { RotateCcw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { WorkflowBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ActivityFeed } from '@/features/workflows/activity-feed'
import { StageTimeline } from '@/features/workflows/stage-timeline'
import { advanceDemo, approveDemo, createDemo } from '@/services/demo'
import type { StageKey } from '@/types/workspace'
import { STAGES } from '@/utils/stages'
import { focusStage, getStage } from '@/utils/workflow'

/** The real workflow components playing a simulated run. */
export function LiveDemo() {
  const [workflow, setWorkflow] = useState(createDemo)
  const [picked, setPicked] = useState<StageKey | null>(null)
  const isRunning = workflow.status === 'running'

  useEffect(() => {
    if (!isRunning) return
    const timer = window.setInterval(() => setWorkflow(advanceDemo), 300)
    return () => window.clearInterval(timer)
  }, [isRunning])

  const selected = picked ?? focusStage(workflow)
  const stage = getStage(workflow, selected)
  const { agent, duty, icon: Icon } = STAGES[selected]

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div className="flex flex-wrap items-center gap-3">
          <p className="font-semibold">{workflow.title}</p>
          <WorkflowBadge status={workflow.status} />
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setPicked(null)
            setWorkflow(createDemo())
          }}
        >
          <RotateCcw aria-hidden />
          Restart
        </Button>
      </div>
      <div className="grid lg:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="border-line p-5 max-lg:border-b lg:border-r">
          <StageTimeline workflow={workflow} selected={selected} onSelect={setPicked} />
        </div>
        <div className="p-5 md:p-7">
          <div className="flex items-start gap-4">
            <span className="grid size-12 shrink-0 place-content-center rounded-xl bg-violet/15 text-thread">
              <Icon className="size-6" aria-hidden />
            </span>
            <div className="min-h-18">
              <p className="text-lg font-semibold">{selected === 'approval' ? 'Your approval' : `${agent} agent`}</p>
              <p className="mt-0.5 text-muted">{duty}</p>
            </div>
          </div>
          {workflow.status === 'awaiting_approval' && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-waiting/40 bg-waiting/8 p-4">
              <p>
                <span className="font-medium">The agents stopped here.</span> <span className="text-muted">Only you can continue.</span>
              </p>
              <Button
                variant="approve"
                onClick={() => {
                  setPicked(null)
                  setWorkflow(approveDemo)
                }}
              >
                Approve the example
              </Button>
            </div>
          )}
          {stage.log.length > 0 && (
            <ul className="mt-5 space-y-1.5 rounded-lg border border-line bg-canvas p-4 font-mono text-xs">
              {stage.log.map(({ text }) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          )}
          <h3 className="mt-7 mb-4 text-sm text-muted">Latest activity</h3>
          <ActivityFeed events={workflow.events} limit={5} />
        </div>
      </div>
    </div>
  )
}
