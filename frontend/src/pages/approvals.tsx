import { ArrowLeft, CircleCheck, UserCheck } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { RiskBadge, WorkflowBadge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button'
import { FilterBar } from '@/components/ui/controls'
import { PageHeading, Panel } from '@/components/ui/panel'
import { EmptyState, QueryView } from '@/components/ui/states'
import { ChangeBrowser, LineCounts } from '@/features/review/change-browser'
import { DecisionPanel } from '@/features/review/decision-panel'
import { FindingsList } from '@/features/review/findings-list'
import { QualityScore } from '@/features/review/quality-score'
import { TestList, TestSummary } from '@/features/review/test-results'
import { useNow } from '@/hooks/use-now'
import { useWorkflow, useWorkflows } from '@/hooks/use-workspace'
import type { Workflow } from '@/types/workspace'
import { formatAgo, plural } from '@/utils/format'
import { assessRisk, changeTotals } from '@/utils/workflow'
import { TONES } from '@/utils/tones'

export function ApprovalsPage() {
  return (
    <>
      <PageHeading icon={UserCheck} tone={TONES.gold} title="Approvals" note="Agents stop here and wait. Nothing reaches GitHub until you approve it." />
      <QueryView query={useWorkflows()}>
        {(workflows) => {
          const pending = workflows.filter(({ status }) => status === 'awaiting_approval')
          if (pending.length > 0) return <ul className="space-y-3">{pending.map((workflow) => <ApprovalCard key={workflow.id} id={workflow.id} />)}</ul>
          return (
            <EmptyState icon={CircleCheck} tone={TONES.green} title="Nothing needs your approval" text="When agents finish a task, their change appears here for you to check.">
              <ButtonLink>
                <Link to="/app/tasks/new">New task</Link>
              </ButtonLink>
            </EmptyState>
          )
        }}
      </QueryView>
    </>
  )
}

/** Loads the whole task, because lists leave out the change and its results. */
function ApprovalCard({ id }: { id: string }) {
  return (
    <li>
      <QueryView query={useWorkflow(id)}>{(workflow) => <ApprovalSummary workflow={workflow} />}</QueryView>
    </li>
  )
}

function ApprovalSummary({ workflow }: { workflow: Workflow }) {
  const now = useNow()
  const { level, reasons } = assessRisk(workflow)
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-4 rounded-xl border border-line bg-surface p-5">
      <div className="min-w-0 basis-72 grow">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-semibold">{workflow.title}</h2>
          <RiskBadge level={level} />
        </div>
        <p className="mt-1 text-sm text-muted">{reasons[0]}</p>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
          <span className="font-mono text-xs leading-5">{workflow.repositoryName}</span>
          <span>{plural(workflow.results.changes.length, 'file')}</span>
          <LineCounts {...changeTotals(workflow)} />
          <span>waiting since {formatAgo(workflow.events.at(-1)?.at ?? workflow.createdAt, now)}</span>
        </p>
      </div>
      <ButtonLink>
        <Link to={`/app/approvals/${workflow.id}`}>Review and decide</Link>
      </ButtonLink>
    </div>
  )
}

export function ApprovalDetailPage() {
  const { workflowId = '' } = useParams()
  return (
    <>
      <Link to="/app/approvals" className="mb-4 inline-flex items-center gap-2 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden />
        All approvals
      </Link>
      <QueryView query={useWorkflow(workflowId)}>{(workflow) => <ApprovalDetail workflow={workflow} />}</QueryView>
    </>
  )
}

function ApprovalDetail({ workflow }: { workflow: Workflow }) {
  const [tab, setTab] = useState<'changes' | 'tests' | 'findings'>('changes')
  const [file, setFile] = useState<string>()
  const { results } = workflow
  return (
    <>
      <PageHeading title={workflow.title} note={workflow.description}>
        <ButtonLink variant="outline">
          <Link to={`/app/workflows/${workflow.id}`}>See how it was made</Link>
        </ButtonLink>
      </PageHeading>
      {workflow.status === 'awaiting_approval' ? (
        <div className="grid items-stretch gap-4 xl:grid-cols-2">
          <DecisionPanel workflow={workflow} />
          <Panel className="grid items-center">
            <QualityScore results={results} />
          </Panel>
        </div>
      ) : (
        <Panel className="flex flex-wrap items-center gap-3">
          <WorkflowBadge status={workflow.status} />
          <p className="text-muted">This task is not waiting for a decision.</p>
        </Panel>
      )}
      <div className="mt-6 mb-4">
        <FilterBar
          label="What to review"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'changes', label: `Code changes (${results.changes.length})` },
            { value: 'tests', label: `Tests (${results.tests.length})` },
            { value: 'findings', label: `Findings (${results.findings.length})` },
          ]}
        />
      </div>
      {tab === 'changes' && <ChangeBrowser changes={results.changes} selected={file} onSelect={setFile} />}
      {tab === 'tests' && (
        <div className="space-y-4">
          <TestSummary results={results} />
          <TestList results={results} />
        </div>
      )}
      {tab === 'findings' && (
        <FindingsList
          findings={results.findings}
          onOpenFile={(path) => {
            setFile(path)
            setTab('changes')
          }}
        />
      )}
    </>
  )
}
