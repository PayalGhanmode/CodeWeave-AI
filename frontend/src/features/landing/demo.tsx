import { RotateCcw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { WorkflowBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ActivityFeed } from '@/features/workflows/activity-feed'
import { LiveCode } from '@/features/workflows/live-code'
import { Weave } from '@/features/workflows/weave'
import { advanceDemo, approveDemo, createDemo, createDemoInProgress } from '@/services/demo'
import type { StageKey } from '@/types/workspace'
import { STAGES } from '@/utils/stages'
import { focusStage, getStage } from '@/utils/workflow'

/** The real workflow components playing a simulated run. */
export function LiveDemo() {
  const [workflow, setWorkflow] = useState(createDemoInProgress)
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
    <div className="overflow-hidden rounded-2xl border border-line-strong/30 bg-surface shadow-2xl shadow-black/70 lit">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-2.5 sm:px-5">
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm font-semibold">{workflow.title}</p>
          <WorkflowBadge status={workflow.status} />
          <span className="text-sm text-muted max-sm:hidden">Simulated run</span>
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
      <div className="border-b border-line px-1 py-6 sm:px-4">
        <Weave workflow={workflow} selected={selected} onSelect={setPicked} />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-h-96 min-w-0 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-content-center rounded-lg bg-violet/15 text-thread">
              <Icon className="size-5" aria-hidden />
            </span>
            <div>
              <p className="font-semibold">{selected === 'approval' ? 'Your approval' : `${agent} agent`}</p>
              <p className="text-sm text-muted">{duty}</p>
            </div>
          </div>
          {workflow.status === 'awaiting_approval' && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-waiting/40 bg-waiting/8 p-4">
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
          {selected === 'development' && stage.status !== 'waiting' ? (
            <div className="mt-4">
              <LiveCode changes={workflow.results.changes} progress={stage.progress} />
            </div>
          ) : (
            stage.log.length > 0 && (
              <ul className="mt-4 space-y-2 rounded-lg border border-line bg-panel p-4 font-mono text-xs">
                {stage.log.map(({ text }) => (
                  <li key={text}>{text}</li>
                ))}
              </ul>
            )
          )}
        </div>
        <div className="border-line p-4 max-lg:border-t sm:p-5 lg:border-l">
          <h3 className="mb-4 text-sm text-muted">Latest activity</h3>
          <ActivityFeed events={workflow.events} limit={5} />
        </div>
      </div>
    </div>
  )
}