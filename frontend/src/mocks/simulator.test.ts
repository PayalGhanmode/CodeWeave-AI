import { describe, expect, test } from 'vitest'
import { buildWorkflow } from '@/mocks/seed'
import { decide, MAX_ROUNDS, step } from '@/mocks/simulator'
import type { Workflow } from '@/types/workspace'
import { getStage } from '@/utils/workflow'

const create = (failingRounds: number) =>
  buildWorkflow({
    id: 'w1',
    title: 'Task',
    description: 'Do it',
    repository: { id: 'r1', name: 'acme/shop' },
    branch: 'main',
    createdBy: 'Ada',
    createdAt: 0,
    sample: 'auth',
    failingRounds,
  })

function run(workflow: Workflow, until: (workflow: Workflow) => boolean = ({ status }) => status !== 'running') {
  let current = workflow
  for (let tick = 1; tick < 1000 && !until(current); tick += 1) current = step(current, 3000, tick)
  return current
}

describe('simulated workflow', () => {
  test('failed tests go back to the developer, then the run waits for approval', () => {
    const finished = run(create(1))
    expect(finished.status).toBe('awaiting_approval')
    expect(finished.round).toBe(2)
    expect(getStage(finished, 'testing').runs.map(({ status }) => status)).toEqual(['failed'])
    expect(getStage(finished, 'pull_request').status).toBe('waiting')
  })

  test('review and security run at the same time', () => {
    const current = run(create(0), (workflow) => getStage(workflow, 'review').status === 'running')
    expect(getStage(current, 'security').status).toBe('running')
  })

  test('it stops after the last allowed round', () => {
    const finished = run(create(MAX_ROUNDS))
    expect(finished.status).toBe('failed')
    expect(getStage(finished, 'review').status).toBe('waiting')
  })

  test('only an approval leads to a pull request', () => {
    const waiting = run(create(0))
    expect(step(waiting, 1_000_000, 1)).toBe(waiting)
    expect(run(decide(waiting, { type: 'approve', comment: '', at: 1 })).status).toBe('completed')
    expect(run(decide(waiting, { type: 'reject', comment: 'No', at: 1 })).status).toBe('rejected')
  })

  test('requested changes run every later check again before asking again', () => {
    const again = run(decide(run(create(0)), { type: 'request_changes', comment: 'Rename it', at: 1 }))
    expect(again.status).toBe('awaiting_approval')
    expect(again.round).toBe(2)
    for (const key of ['testing', 'review', 'security'] as const) expect(getStage(again, key).round).toBe(2)
  })
})
