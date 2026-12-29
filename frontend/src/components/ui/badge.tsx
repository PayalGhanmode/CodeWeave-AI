import { Ban, CircleCheck, CircleDot, CircleX, Clock, FileDiff, OctagonAlert, TriangleAlert, UserCheck, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Risk, Severity, StageStatus, WorkflowStatus } from '@/types/workspace'
import { cn } from '@/utils/cn'

type Tone = 'passed' | 'waiting' | 'failed' | 'active' | 'neutral'

const TONES: Record<Tone, string> = {
  passed: 'bg-passed/10 text-passed',
  waiting: 'bg-waiting/10 text-waiting',
  failed: 'bg-failed/10 text-failed',
  active: 'bg-violet/16 text-thread',
  neutral: 'bg-raised text-muted',
}

export function Badge({ tone = 'neutral', icon: Icon, children }: { tone?: Tone; icon?: LucideIcon; children: ReactNode }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs leading-4 font-medium whitespace-nowrap', TONES[tone])}>
      {Icon && <Icon className="size-3.5" aria-hidden />}
      {children}
    </span>
  )
}

const WORKFLOW: Record<WorkflowStatus, [Tone, LucideIcon, string]> = {
  queued: ['waiting', Clock, 'In queue'],
  running: ['active', CircleDot, 'Running'],
  awaiting_approval: ['active', UserCheck, 'Needs approval'],
  drafted: ['active', FileDiff, 'Ready, not tested'],
  completed: ['passed', CircleCheck, 'Completed'],
  failed: ['failed', CircleX, 'Failed'],
  rejected: ['neutral', Ban, 'Rejected'],
  cancelled: ['neutral', Ban, 'Cancelled'],
}
export const WORKFLOW_LABELS = Object.fromEntries(Object.entries(WORKFLOW).map(([key, value]) => [key, value[2]])) as Record<WorkflowStatus, string>

export function WorkflowBadge({ status }: { status: WorkflowStatus }) {
  const [tone, icon, label] = WORKFLOW[status]
  return <Badge tone={tone} icon={icon}>{label}</Badge>
}

const STAGE: Record<StageStatus, [Tone, LucideIcon, string]> = {
  waiting: ['neutral', Clock, 'Waiting'],
  running: ['active', CircleDot, 'Working'],
  completed: ['passed', CircleCheck, 'Completed'],
  failed: ['failed', CircleX, 'Failed'],
  cancelled: ['neutral', Ban, 'Cancelled'],
}
export function StageBadge({ status }: { status: StageStatus }) {
  const [tone, icon, label] = STAGE[status]
  return <Badge tone={tone} icon={icon}>{label}</Badge>
}

const SEVERITY: Record<Severity, [Tone, LucideIcon, string]> = {
  critical: ['failed', OctagonAlert, 'Critical'],
  major: ['waiting', TriangleAlert, 'Major'],
  minor: ['neutral', CircleDot, 'Minor'],
}
export function SeverityBadge({ severity }: { severity: Severity }) {
  const [tone, icon, label] = SEVERITY[severity]
  return <Badge tone={tone} icon={icon}>{label}</Badge>
}

const RISK: Record<Risk, [Tone, LucideIcon, string]> = {
  low: ['passed', CircleCheck, 'Low risk'],
  medium: ['waiting', TriangleAlert, 'Medium risk'],
  high: ['failed', OctagonAlert, 'High risk'],
}
export function RiskBadge({ level }: { level: Risk }) {
  const [tone, icon, label] = RISK[level]
  return <Badge tone={tone} icon={icon}>{label}</Badge>
}
