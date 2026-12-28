/**
 * Plays a workflow forward. This stands in for the agent engine until the backend has one.
 * It is a pure function of its input, so sample history and live runs use the same rules.
 */
import type { Stage, StageKey, Workflow, WorkflowEvent } from '@/types/workspace'
import { STAGE_ORDER, STAGES } from '@/utils/stages'

export const MAX_ROUNDS = 3

const SCRIPT: Record<Exclude<StageKey, 'approval'>, { seconds: number; tokens: number; log: string[]; done: string }> = {
  requirements: {
    seconds: 42,
    tokens: 1900,
    log: ['Reading the request', 'Checking project conventions', 'Writing acceptance criteria'],
    done: 'Wrote 6 acceptance criteria',
  },
  repository: {
    seconds: 72,
    tokens: 5200,
    log: ['Listing directories', 'Searching for related code', 'Reading the most relevant files', 'Recording patterns to follow'],
    done: 'Found the relevant files and patterns',
  },
  planning: {
    seconds: 55,
    tokens: 3100,
    log: ['Ordering tasks by dependency', 'Marking tasks that can run in parallel', 'Estimating complexity'],
    done: 'Created 5 tasks',
  },
  development: {
    seconds: 156,
    tokens: 14800,
    log: ['Reading cited files', 'Writing code changes', 'Updating related call sites', 'Checking the diff applies cleanly'],
    done: 'Proposed the code changes',
  },
  testing: {
    seconds: 68,
    tokens: 4600,
    log: ['Preparing an isolated container', 'Writing missing tests', 'Running pytest', 'Collecting coverage'],
    done: 'All tests pass',
  },
  review: {
    seconds: 84,
    tokens: 6400,
    log: ['Reading the full diff', 'Checking error handling', 'Comparing with acceptance criteria', 'Rating findings'],
    done: 'Finished the code review',
  },
  security: {
    seconds: 62,
    tokens: 3900,
    log: ['Scanning for secrets', 'Running Bandit', 'Checking authentication and queries'],
    done: 'Finished the security analysis',
  },
  documentation: {
    seconds: 38,
    tokens: 2400,
    log: ['Updating docstrings', 'Updating the README section'],
    done: 'Updated the documentation',
  },
  pull_request: {
    seconds: 12,
    tokens: 0,
    log: ['Creating the branch', 'Committing the approved files', 'Opening the pull request'],
    done: 'Opened the pull request',
  },
}

const FAILURE = '1 of the new tests failed'

export const newStages = (): Stage[] =>
  STAGE_ORDER.map((key) => ({ key, status: 'waiting', round: 1, elapsedMs: 0, progress: 0, tokens: 0, log: [], runs: [] }))

function find(workflow: Workflow, key: StageKey) {
  return workflow.stages.find((stage) => stage.key === key) as Stage
}

function addEvent(workflow: Workflow, at: number, stage: WorkflowEvent['stage'], text: string, tone: WorkflowEvent['tone'] = 'info') {
  workflow.events.push({ id: (workflow.events.at(-1)?.id ?? 0) + 1, at, stage, tone, text })
}

function begin(workflow: Workflow, key: StageKey, at: number) {
  const stage = find(workflow, key)
  if (stage.elapsedMs > 0) {
    stage.runs.push({
      round: stage.round,
      status: stage.status === 'failed' ? 'failed' : 'completed',
      durationMs: stage.elapsedMs,
      tokens: stage.tokens,
      summary: stage.status === 'failed' ? FAILURE : key === 'approval' ? 'Changes requested' : SCRIPT[key].done,
    })
  }
  Object.assign(stage, { status: 'running', round: workflow.round, elapsedMs: 0, progress: 0, tokens: 0, log: [] })
  if (key !== 'approval') addEvent(workflow, at, key, `Started: ${STAGES[key].label.toLowerCase()}`)
}

/** Sends the change back to the developer. Later stages will run again. */
function rework(workflow: Workflow, at: number, reason: string) {
  workflow.round += 1
  addEvent(workflow, at, 'supervisor', reason)
  begin(workflow, 'development', at)
}

function finish(workflow: Workflow, stage: Stage, at: number) {
  const { key } = stage
  if (key === 'testing' && workflow.round <= workflow.failingRounds) {
    stage.status = 'failed'
    addEvent(workflow, at, key, FAILURE, 'error')
    if (workflow.round >= MAX_ROUNDS) {
      workflow.status = 'failed'
      workflow.finishedAt = at
      addEvent(workflow, at, 'supervisor', `Stopped after ${MAX_ROUNDS} rounds. A person needs to look at this.`, 'error')
    } else {
      rework(workflow, at, `Sent back to Developer for round ${workflow.round + 1}`)
    }
    return
  }

  stage.status = 'completed'
  if (key !== 'approval') addEvent(workflow, at, key, SCRIPT[key].done, 'success')

  switch (key) {
    case 'requirements':
      return begin(workflow, 'repository', at)
    case 'repository':
      return begin(workflow, 'planning', at)
    case 'planning':
      addEvent(workflow, at, 'supervisor', 'Delegated 5 tasks to Developer')
      return begin(workflow, 'development', at)
    case 'development':
      return begin(workflow, 'testing', at)
    case 'testing':
      addEvent(workflow, at, 'supervisor', 'Started code review and security analysis in parallel')
      begin(workflow, 'review', at)
      return begin(workflow, 'security', at)
    case 'review':
    case 'security': {
      const other = find(workflow, key === 'review' ? 'security' : 'review')
      if (other.status === 'completed') begin(workflow, 'documentation', at)
      return
    }
    case 'documentation':
      begin(workflow, 'approval', at)
      workflow.status = 'awaiting_approval'
      return addEvent(workflow, at, 'approval', 'Waiting for your approval', 'waiting')
    case 'pull_request':
      workflow.status = 'completed'
      workflow.finishedAt = at
  }
}

/** Returns the workflow after `ms` more of agent time. */
export function step(workflow: Workflow, ms: number, at: number): Workflow {
  if (workflow.status !== 'running') return workflow
  const next = structuredClone(workflow)
  for (const stage of next.stages.filter(({ status }) => status === 'running')) {
    if (stage.key === 'approval') continue
    const script = SCRIPT[stage.key]
    stage.elapsedMs = Math.min(stage.elapsedMs + ms, script.seconds * 1000)
    const progress = stage.elapsedMs / (script.seconds * 1000)
    stage.progress = progress
    stage.tokens = Math.round(script.tokens * progress)
    const visible = Math.min(script.log.length, Math.floor(progress * script.log.length) + 1)
    for (const text of script.log.slice(stage.log.length, visible)) stage.log.push({ at, text })
    if (progress >= 1) finish(next, stage, at)
  }
  return next
}

export function start(workflow: Workflow, at: number): Workflow {
  const next = structuredClone(workflow)
  addEvent(next, at, 'supervisor', 'Accepted the task and chose the agents')
  begin(next, 'requirements', at)
  return next
}

export function decide(workflow: Workflow, decision: NonNullable<Workflow['decision']>): Workflow {
  const next = structuredClone(workflow)
  const approval = find(next, 'approval')
  const { type, at, comment } = decision
  next.decision = decision
  approval.elapsedMs = Math.max(1, at - (next.events.at(-1)?.at ?? at))
  if (type === 'approve') {
    approval.status = 'completed'
    next.status = 'running'
    addEvent(next, at, 'approval', 'You approved the change', 'success')
    begin(next, 'pull_request', at)
  } else if (type === 'reject') {
    approval.status = 'failed'
    next.status = 'rejected'
    next.finishedAt = at
    addEvent(next, at, 'approval', `You rejected the change: ${comment}`, 'error')
  } else {
    approval.status = 'waiting'
    next.status = 'running'
    addEvent(next, at, 'approval', `You asked for changes: ${comment}`, 'waiting')
    rework(next, at, `Sent your request to Developer for round ${next.round + 1}`)
  }
  return next
}

export function cancel(workflow: Workflow, at: number): Workflow {
  const next = structuredClone(workflow)
  for (const stage of next.stages) if (stage.status === 'running') stage.status = 'cancelled'
  next.status = 'cancelled'
  next.finishedAt = at
  addEvent(next, at, 'supervisor', 'You cancelled this workflow', 'error')
  return next
}
