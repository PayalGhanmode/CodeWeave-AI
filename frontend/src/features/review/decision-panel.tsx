import { useState } from 'react'
import { useNavigate } from 'react-router'
import { RiskBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { useAccess, useAction } from '@/hooks/use-workspace'
import { decideWorkflow } from '@/services/workspace'
import type { Decision, Workflow } from '@/types/workspace'
import { plural } from '@/utils/format'
import { assessRisk } from '@/utils/workflow'

const COPY: Record<Decision, { title: string; text: string; action: string; label: string; toast: string }> = {
  approve: {
    title: 'Approve and open a pull request?',
    text: 'This approves exactly the change you see here. If anything changes later, you will be asked again.',
    action: 'Approve and open pull request',
    label: 'Comment (optional)',
    toast: 'Approved. Opening the pull request.',
  },
  request_changes: {
    title: 'Ask for changes?',
    text: 'The agents start again with your comment and go on from this change. Tests and reviews then run again.',
    action: 'Send request',
    label: 'What should change?',
    toast: 'Sent back to the Developer agent',
  },
  reject: {
    title: 'Reject this change?',
    text: 'The workflow ends here and nothing is sent to GitHub. The history is kept.',
    action: 'Reject change',
    label: 'Why are you rejecting it?',
    toast: 'Change rejected',
  },
}

export function DecisionPanel({ workflow }: { workflow: Workflow }) {
  const [decision, setDecision] = useState<Decision | null>(null)
  const { canWork } = useAccess()
  const { level, reasons } = assessRisk(workflow)
  const last = workflow.events.at(-1)

  return (
    <section aria-labelledby="decision-title" className="rounded-xl border-2 border-waiting/50 bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="decision-title" className="text-lg font-semibold">
          Your decision
        </h2>
        <RiskBadge level={level} />
      </div>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-muted marker:text-line-strong">
        {reasons.map((reason) => (
          <li key={reason}>{reason}</li>
        ))}
      </ul>
      {last?.tone === 'error' && (
        <p role="alert" className="mt-4 rounded-lg bg-failed/8 p-3 text-sm text-failed">
          {last.text}
        </p>
      )}
      <p className="mt-4 text-sm text-muted">
        Approving creates branch <span className="font-mono text-xs text-ink">{workflow.publishBranch}</span>, commits {plural(workflow.results.changes.length, 'file')} and opens a pull request into{' '}
        <span className="font-mono text-xs text-ink">{workflow.branch}</span>.
      </p>
      {canWork && (
        <div className="mt-5 flex flex-wrap gap-2">
          <Button variant="approve" onClick={() => setDecision('approve')}>
            Approve changes
          </Button>
          <Button variant="outline" onClick={() => setDecision('request_changes')}>
            Request modifications
          </Button>
          <Button variant="danger" onClick={() => setDecision('reject')}>
            Reject
          </Button>
        </div>
      )}
      {decision && <DecisionDialog key={decision} workflow={workflow} decision={decision} isHighRisk={level === 'high'} onClose={() => setDecision(null)} />}
    </section>
  )
}

interface DecisionDialogProps {
  workflow: Workflow
  decision: Decision
  isHighRisk: boolean
  onClose: () => void
}

function DecisionDialog({ workflow, decision, isHighRisk, onClose }: DecisionDialogProps) {
  const navigate = useNavigate()
  const [comment, setComment] = useState('')
  const [hasConfirmed, setHasConfirmed] = useState(false)
  const copy = COPY[decision]
  const decide = useAction(decideWorkflow, copy.toast)
  const isApproval = decision === 'approve'
  const needsComment = !isApproval || isHighRisk
  const canSubmit = (!needsComment || comment.trim().length > 0) && (!isApproval || hasConfirmed)

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={copy.title} description={copy.text}>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          decide.mutate(
            { id: workflow.id, type: decision, comment: comment.trim(), changeHash: workflow.changeHash },
            { onSuccess: () => void navigate(decision === 'reject' ? '/app/approvals' : `/app/workflows/${workflow.id}`) },
          )
        }}
      >
        <label htmlFor="decision-comment" className="mb-1.5 block text-sm font-medium">
          {isApproval && isHighRisk ? 'Why is this safe to approve despite the high risk?' : copy.label}
        </label>
        <textarea
          id="decision-comment"
          rows={3}
          value={comment}
          required={needsComment}
          onChange={(event) => setComment(event.target.value)}
          className="w-full rounded-lg border border-line-strong/70 bg-canvas px-3 py-2 text-sm"
        />
        {isApproval && (
          <label className="mt-4 flex cursor-pointer gap-3 text-sm">
            <input type="checkbox" checked={hasConfirmed} onChange={(event) => setHasConfirmed(event.target.checked)} className="mt-0.5 size-4 shrink-0 accent-violet" />
            I have read the code changes, test results and findings.
          </label>
        )}
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant={isApproval ? 'approve' : decision === 'reject' ? 'danger' : 'primary'} disabled={!canSubmit} isLoading={decide.isPending}>
            {copy.action}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
