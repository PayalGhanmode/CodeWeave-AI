/** Projects that are split into tasks. */
import { api } from '@/services/api'
import { listAll } from '@/services/organizations'
import type { Plan, PlanTask, PlanTaskDraft } from '@/types/plans'

interface PlanTaskBody extends PlanTaskDraft {
  id: string
  status: PlanTask['status']
  workflow_id: string | null
  workflow_status: PlanTask['workflowStatus']
  pull_request_url: string
  is_closed: boolean
  is_stuck: boolean
}
interface PlanBody {
  id: string
  name: string
  description: string
  documents: string[]
  repository_id: string
  repository_name: string
  created_by: string
  created_by_id: string
  created_at: string
  status: Plan['status']
  summary: string
  error: string
  tasks: PlanTaskBody[]
}

const path = (organizationId: string, rest = '') => `/organizations/${organizationId}/plans/${rest}`

const toPlan = (body: PlanBody): Plan => ({
  id: body.id,
  name: body.name,
  description: body.description,
  documents: body.documents,
  repositoryId: body.repository_id,
  repositoryName: body.repository_name,
  createdBy: body.created_by,
  createdById: body.created_by_id,
  createdAt: Date.parse(body.created_at),
  status: body.status,
  summary: body.summary,
  error: body.error,
  tasks: body.tasks.map((task) => ({
    id: task.id,
    title: task.title,
    description: task.description,
    source: task.source,
    status: task.status,
    workflowId: task.workflow_id,
    workflowStatus: task.workflow_status,
    pullRequestUrl: task.pull_request_url,
    isClosed: task.is_closed,
    isStuck: task.is_stuck,
  })),
})

export const listPlans = async (organizationId: string) => (await listAll<PlanBody>(path(organizationId))).map(toPlan)
export const getPlan = async (organizationId: string, id: string) => toPlan(await api<PlanBody>(path(organizationId, `${id}/`)))

export async function createPlan(organizationId: string, input: { name: string; description: string; repositoryId: string; files: File[]; isAllowed: boolean }) {
  const body = new FormData()
  body.set('name', input.name)
  body.set('description', input.description)
  body.set('repository_id', input.repositoryId)
  body.set('allows_external_models', String(input.isAllowed))
  for (const file of input.files) body.append('files', file)
  return toPlan(await api<PlanBody>(path(organizationId), { method: 'POST', body }))
}

export const savePlanTasks = (organizationId: string, { id, tasks }: { id: string; tasks: PlanTaskDraft[] }) =>
  api<PlanBody>(path(organizationId, `${id}/tasks/`), { method: 'PATCH', body: { tasks: tasks.map(({ title, description, source }) => ({ title, description, source })) } })
export const deletePlan = (organizationId: string, id: string) => api<undefined>(path(organizationId, `${id}/`), { method: 'DELETE' })

const action = (name: string) => (organizationId: string, id: string) => api<PlanBody>(path(organizationId, `${id}/${name}/`), { method: 'POST' })
export const writePlanAgain = action('write')
export const startPlan = action('start')
export const retryPlanTask = action('retry')
export const skipPlanTask = action('skip')
