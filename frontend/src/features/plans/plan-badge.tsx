import { CircleCheck, CircleDot, CircleX, ListChecks, TriangleAlert } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { Plan } from '@/types/plans'

export function PlanBadge({ plan }: { plan: Plan }) {
  if (plan.status === 'active' && (plan.error || plan.tasks.some(({ isStuck }) => isStuck))) return <Badge tone="waiting" icon={TriangleAlert}>Needs you</Badge>
  if (plan.status === 'writing') return <Badge tone="active" icon={CircleDot}>Reading</Badge>
  if (plan.status === 'ready') return <Badge tone="waiting" icon={ListChecks}>Check the tasks</Badge>
  if (plan.status === 'active') return <Badge tone="active" icon={CircleDot}>In progress</Badge>
  if (plan.status === 'completed') return <Badge tone="passed" icon={CircleCheck}>Completed</Badge>
  return <Badge tone="failed" icon={CircleX}>Failed</Badge>
}
