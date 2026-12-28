/**
 * Everything the product screens read or change. Each function currently uses sample data.
 * To connect the backend, replace a function's body with a call to `api()` from services/api.
 */
import { buildWorkflow } from '@/mocks/seed'
import { cancel, decide } from '@/mocks/simulator'
import { read, reset, subscribe, write } from '@/mocks/store'
import type { AgentConfig, Decision, LlmConfig, Workflow } from '@/types/workspace'
import { changeTotals } from '@/utils/workflow'

/** Copies the value and answers later, as a network call would. */
function respond<T>(value: T): Promise<T> {
  const copy = structuredClone(value)
  return new Promise((resolve) => setTimeout(() => resolve(copy), import.meta.env.MODE === 'test' ? 0 : 160))
}

function required<T>(value: T | undefined, name: string): T {
  if (value === undefined) throw new Error(`This ${name} does not exist or was removed.`)
  return value
}

export const subscribeToUpdates = subscribe
export const resetSampleData = async () => reset()

export const listRepositories = () => respond(read().repositories)
export const listAvailableRepositories = () => respond(read().available)

export function connectRepository(input: { name: string; allowsExternalModels: boolean }) {
  const id = input.name.split('/').at(-1) ?? input.name
  write((draft) => {
    const source = required(draft.available.find(({ name }) => name === input.name), 'repository')
    draft.available = draft.available.filter((item) => item !== source)
    draft.repositories.unshift({
      ...source,
      id,
      defaultBranch: 'main',
      branches: [{ name: 'main', updatedAt: Date.now() }],
      index: { status: 'indexing', progress: 0, files: 96, commit: 'c41d9e2', at: Date.now() },
      health: { tests: 0, openFindings: 0, docs: 0 },
      allowsExternalModels: input.allowsExternalModels,
      files: draft.repositories[0]?.files ?? [],
    })
  })
  return respond(id)
}

export function reindexRepository(id: string) {
  write((draft) => {
    const repository = required(draft.repositories.find((item) => item.id === id), 'repository')
    repository.index = { ...repository.index, status: 'indexing', progress: 0 }
  })
  return respond(undefined)
}

export function setExternalModels(input: { id: string; isAllowed: boolean }) {
  write((draft) => {
    required(draft.repositories.find(({ id }) => id === input.id), 'repository').allowsExternalModels = input.isAllowed
  })
  return respond(undefined)
}

export const listWorkflows = () => respond(read().workflows)
export async function getWorkflow(id: string) {
  return respond(required(read().workflows.find((item) => item.id === id), 'workflow'))
}

export function createWorkflow(input: { title: string; description: string; repositoryId: string; branch: string }) {
  const repository = required(read().repositories.find(({ id }) => id === input.repositoryId), 'repository')
  const number = Math.max(1000, ...read().workflows.map(({ id }) => Number(id.replace('wf-', '')))) + 1
  const workflow = buildWorkflow({
    id: `wf-${number}`,
    title: input.title,
    description: input.description,
    branch: input.branch,
    repository,
    createdBy: 'You',
    createdAt: Date.now(),
    sample: 'auth',
    failingRounds: 1,
  })
  write((draft) => void draft.workflows.unshift(workflow))
  return respond(workflow.id)
}

function changeWorkflow(id: string, change: (workflow: Workflow) => Workflow) {
  write((draft) => {
    const workflow = required(draft.workflows.find((item) => item.id === id), 'workflow')
    draft.workflows = draft.workflows.map((item) => (item === workflow ? change(item) : item))
  })
  return respond(undefined)
}

export const cancelWorkflow = (id: string) => changeWorkflow(id, (workflow) => cancel(workflow, Date.now()))

export function decideWorkflow(input: { id: string; type: Decision; comment: string }) {
  return changeWorkflow(input.id, (workflow) => {
    if (workflow.status !== 'awaiting_approval') throw new Error('This workflow is no longer waiting for a decision.')
    return decide(workflow, { type: input.type, comment: input.comment, at: Date.now() })
  })
}

export function addReviewComment(input: { id: string; path: string; author: string; body: string }) {
  return changeWorkflow(input.id, (workflow) => ({
    ...workflow,
    comments: [
      ...workflow.comments,
      { id: crypto.randomUUID(), path: input.path, author: input.author, body: input.body, at: Date.now() },
    ],
  }))
}

export function listPullRequests() {
  const { pullRequests, workflows } = read()
  return respond(
    pullRequests.map((item) => {
      const workflow = workflows.find(({ id }) => id === item.workflowId)
      return workflow ? { ...item, ...changeTotals(workflow) } : item
    }),
  )
}

export const getUsage = () => respond(read().usage)

export const listMcpServers = () => respond(read().servers)
export function addMcpServer(input: { name: string; endpoint: string }) {
  write((draft) => {
    draft.servers.push({
      id: crypto.randomUUID(),
      name: input.name,
      endpoint: input.endpoint,
      description: 'Added by your organization. Its tools appear after the first connection.',
      builtIn: false,
      enabled: false,
      tools: [],
    })
  })
  return respond(undefined)
}
export function removeMcpServer(id: string) {
  write((draft) => void (draft.servers = draft.servers.filter((item) => item.id !== id)))
  return respond(undefined)
}
export function setMcpEnabled(input: { serverId: string; tool?: string; isEnabled: boolean }) {
  write((draft) => {
    const server = required(draft.servers.find(({ id }) => id === input.serverId), 'server')
    const target = input.tool ? required(server.tools.find(({ name }) => name === input.tool), 'tool') : server
    target.enabled = input.isEnabled
  })
  return respond(undefined)
}

export const listAgents = () => respond(read().agents)
export function updateAgent(input: Pick<AgentConfig, 'key'> & Partial<Pick<AgentConfig, 'enabled' | 'model' | 'maxSteps'>>) {
  write((draft) => {
    Object.assign(required(draft.agents.find(({ key }) => key === input.key), 'agent'), input)
  })
  return respond(undefined)
}

export const getLlmConfig = () => respond(read().llm)
export function updateLlmConfig(input: LlmConfig) {
  write((draft) => void (draft.llm = input))
  return respond(undefined)
}

export const listNotifications = () => respond(read().notifications)
export function markNotificationsRead() {
  write((draft) => draft.notifications.forEach((item) => (item.isRead = true)))
  return respond(undefined)
}
