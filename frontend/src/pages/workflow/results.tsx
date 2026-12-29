import { FlaskConical, Hourglass } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { FilterBar } from '@/components/ui/controls'
import { Panel } from '@/components/ui/panel'
import { EmptyState } from '@/components/ui/states'
import { ChangeBrowser } from '@/features/review/change-browser'
import { ReviewComments } from '@/features/review/comments'
import { DecisionPanel } from '@/features/review/decision-panel'
import { FindingsList } from '@/features/review/findings-list'
import { QualityScore } from '@/features/review/quality-score'
import { TestList, TestSummary } from '@/features/review/test-results'
import { useCurrentWorkflow } from '@/pages/workflow/layout'
import type { Severity, StageKey } from '@/types/workspace'
import { STAGES } from '@/utils/stages'
import { hasFinished } from '@/utils/workflow'

/** Shows results only after the agent that produces them has finished. */
function Ready({ stage, children }: { stage: StageKey; children: ReactNode }) {
  const workflow = useCurrentWorkflow()
  if (hasFinished(workflow, stage)) return children
  if (workflow.status === 'drafted') {
    return <EmptyState icon={Hourglass} title="Not done for this change" text={`The ${STAGES[stage].agent} agent is still being built, so this change has not been checked.`} />
  }
  const hasStopped = ['failed', 'cancelled', 'rejected'].includes(workflow.status)
  return (
    <EmptyState
      icon={Hourglass}
      title={hasStopped ? 'This stage did not run' : 'Nothing here yet'}
      text={hasStopped ? 'The workflow stopped before it got here.' : `Results appear here as soon as the ${STAGES[stage].agent} agent is done.`}
    />
  )
}

export function ChangesPage() {
  const workflow = useCurrentWorkflow()
  const [params, setParams] = useSearchParams()
  return (
    <Ready stage="development">
      <ChangeBrowser changes={workflow.results.changes} selected={params.get('file') ?? undefined} onSelect={(file) => setParams({ file }, { replace: true })} />
    </Ready>
  )
}

export function TestsPage() {
  const { results, round, status, stages } = useCurrentWorkflow()
  const isRerun = status === 'running' && round > 1 && stages.some(({ key, status: stage }) => key === 'testing' && stage !== 'completed')
  return (
    <Ready stage="testing">
      {isRerun ? (
        <EmptyState icon={FlaskConical} title="Tests are being fixed" text={`The last run failed. The agents are working on round ${round}, and new results will appear here.`} />
      ) : (
        <div className="space-y-4">
          <TestSummary results={results} />
          <TestList results={results} />
        </div>
      )}
    </Ready>
  )
}

export function ReviewPage() {
  const workflow = useCurrentWorkflow()
  const navigate = useNavigate()
  const [filter, setFilter] = useState<Severity | 'all'>('all')
  const { findings } = workflow.results
  return (
    <Ready stage="review">
      <div className="space-y-4">
        <Panel>
          <QualityScore results={workflow.results} />
        </Panel>
        {workflow.status === 'awaiting_approval' && <DecisionPanel workflow={workflow} />}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <h2 className="text-lg font-semibold">Findings</h2>
          <FilterBar
            label="Severity"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'All' },
              { value: 'critical', label: 'Critical' },
              { value: 'major', label: 'Major' },
              { value: 'minor', label: 'Minor' },
            ]}
          />
        </div>
        <FindingsList
          findings={findings.filter(({ severity }) => filter === 'all' || severity === filter)}
          onOpenFile={(path) => void navigate(`/app/workflows/${workflow.id}/changes?file=${encodeURIComponent(path)}`)}
        />
        <ReviewComments workflow={workflow} />
      </div>
    </Ready>
  )
}

export function SecurityPage() {
  const workflow = useCurrentWorkflow()
  const navigate = useNavigate()
  return (
    <Ready stage="security">
      <p className="mb-4 max-w-prose text-muted">Results from the scanners and the Security agent. Tools can miss problems, so an empty list is not a guarantee.</p>
      <FindingsList
        findings={workflow.results.findings.filter(({ source }) => source === 'security')}
        onOpenFile={(path) => void navigate(`/app/workflows/${workflow.id}/changes?file=${encodeURIComponent(path)}`)}
      />
    </Ready>
  )
}
