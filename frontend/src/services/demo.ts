/** The simulated run shown to visitors on the landing page. It never touches workspace data. */
import { buildWorkflow } from '@/mocks/seed'
import { decide, step } from '@/mocks/simulator'
import type { Workflow } from '@/types/workspace'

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

export const advanceDemo = (workflow: Workflow) => step(workflow, 5000, Date.now())
export const approveDemo = (workflow: Workflow) => decide(workflow, { type: 'approve', comment: '', at: Date.now() })
