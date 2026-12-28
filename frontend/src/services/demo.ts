/** The simulated run shown to visitors on the landing page. It never touches workspace data. */
import { buildWorkflow } from '@/mocks/seed'
import { decide, step } from '@/mocks/simulator'
import type { Workflow } from '@/types/workspace'
import { getStage } from '@/utils/workflow'

export const createDemo = () =>
  buildWorkflow({
    id: 'demo',
    title: 'Add JWT authentication',
    description: 'Add JWT authentication with refresh token rotation and tests.',
    repository: { id: 'shop-api', name: 'acme/shop-api' },
    branch: 'main',
    createdBy: 'You',
    createdAt: Date.now(),
    sample: 'auth',
    failingRounds: 1,
  })

/** The same run, already at the point where code is being written. */
export function createDemoInProgress() {
  let workflow = createDemo()
  while (workflow.status === 'running' && getStage(workflow, 'development').progress < 0.3) workflow = advanceDemo(workflow)
  return workflow
}

export const advanceDemo = (workflow: Workflow) => step(workflow, 5000, Date.now())
export const approveDemo = (workflow: Workflow) => decide(workflow, { type: 'approve', comment: '', at: Date.now() })
