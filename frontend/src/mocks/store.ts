/**
 * An in-browser stand-in for the parts of the backend that do not exist yet.
 * Only files in src/services may import it.
 */
import { createSeed, type SampleState } from '@/mocks/seed'
import { step } from '@/mocks/simulator'
import { changeTotals } from '@/utils/workflow'

export type SampleEvent = { type: 'workflow'; id: string } | { type: 'changed' }

const STORAGE_KEY = 'codeweave-sample-v1'
/** Agent time passes faster than real time so a run can be watched in a few minutes. */
export const SIMULATION_SPEED = 6
const TICK_MS = 500

let state: SampleState | null = null
const listeners = new Set<(event: SampleEvent) => void>()
let timer: number | undefined

function save() {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Storage may be full or blocked. The sample then lasts until the page reloads.
  }
}

export function read(): SampleState {
  if (state) return state
  try {
    const stored = sessionStorage.getItem(STORAGE_KEY)
    if (stored) state = JSON.parse(stored) as SampleState
  } catch {
    state = null
  }
  state ??= createSeed(Date.now())
  return state
}

export function write(change: (draft: SampleState) => void, event: SampleEvent = { type: 'changed' }) {
  const next = structuredClone(read())
  change(next)
  state = next
  save()
  listeners.forEach((listener) => listener(event))
}

export function reset() {
  state = createSeed(Date.now())
  save()
  listeners.forEach((listener) => listener({ type: 'changed' }))
}

function tick() {
  const current = read()
  const now = Date.now()
  for (const workflow of current.workflows) {
    if (workflow.status !== 'running') continue
    const next = step(workflow, TICK_MS * SIMULATION_SPEED, now)
    const hasEnded = next.status !== 'running'
    write(
      (draft) => {
        draft.workflows = draft.workflows.map((item) => (item.id === next.id ? next : item))
        if (next.status === 'awaiting_approval') {
          draft.notifications.unshift({ id: `n-${now}`, title: 'Approval needed', text: `${next.title} is ready for your decision.`, at: now, link: `/app/approvals/${next.id}`, isRead: false })
        }
        if (next.status === 'completed') {
          const number = Math.max(...draft.pullRequests.map((item) => item.number)) + 1
          const stored = draft.workflows.find(({ id }) => id === next.id)
          if (stored) stored.pullRequest = number
          draft.pullRequests.unshift({ number, title: next.title, repositoryName: next.repositoryName, branch: `codeweave/${next.id}`, status: 'open', ...changeTotals(next), createdAt: now, workflowId: next.id })
        }
      },
      hasEnded ? { type: 'changed' } : { type: 'workflow', id: next.id },
    )
  }
  if (read().repositories.some(({ index }) => index.status === 'indexing')) {
    write((draft) => {
      for (const { index } of draft.repositories) {
        if (index.status !== 'indexing') continue
        index.progress = Math.min(1, index.progress + 0.08)
        if (index.progress >= 1) Object.assign(index, { status: 'indexed', at: now })
      }
    })
  }
}

/** Behaves like the planned WebSocket: the simulation runs while someone is listening. */
export function subscribe(listener: (event: SampleEvent) => void) {
  listeners.add(listener)
  timer ??= window.setInterval(tick, TICK_MS)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      window.clearInterval(timer)
      timer = undefined
    }
  }
}
