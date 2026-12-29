/** Everything the product screens read or change, inside one organization. */
import { api } from '@/services/api'
import { listAll } from '@/services/organizations'
import type {
  Activity,
  AgentConfig,
  AppNotification,
  CodeIndex,
  CodeMatch,
  Commit,
  Decision,
  GitHubRepository,
  LlmConfig,
  McpServer,
  PullRequest,
  Repository,
  Workflow,
  WorkflowResults,
  WorkflowStatus,
} from '@/types/workspace'
import { emptyStages } from '@/utils/workflow'

const path = (organizationId: string, rest: string) => `/organizations/${organizationId}/${rest}`
const query = (values: Record<string, string>) => `?${new URLSearchParams(values)}`

interface GitHubRepositoryBody {
  full_name: string
  description: string
  avatar_url: string
  html_url: string
  language: string
  stars: number
  pushed_at: string | null
}
interface RepositoryBody extends GitHubRepositoryBody {
  id: string
  default_branch: string
  open_issues: number
  synced_at: string
  allows_external_models: boolean
  index_status: CodeIndex['status']
  index_error: string
  indexed_at: string | null
  indexed_sha: string
  index_stats: { files?: number; is_partial?: boolean }
}

const toGitHubRepository = (body: GitHubRepositoryBody): GitHubRepository => ({
  name: body.full_name,
  description: body.description,
  avatarUrl: body.avatar_url,
  url: body.html_url,
  language: body.language,
  stars: body.stars,
  pushedAt: body.pushed_at ? Date.parse(body.pushed_at) : null,
})
const toRepository = (body: RepositoryBody): Repository => ({
  ...toGitHubRepository(body),
  id: body.id,
  defaultBranch: body.default_branch,
  openIssues: body.open_issues,
  syncedAt: Date.parse(body.synced_at),
  allowsExternalModels: body.allows_external_models,
  index: {
    status: body.index_status,
    error: body.index_error,
    readAt: body.indexed_at ? Date.parse(body.indexed_at) : null,
    sha: body.indexed_sha,
    files: body.index_stats.files ?? 0,
    isPartial: body.index_stats.is_partial ?? false,
  },
})

export const listRepositories = async (organizationId: string) => (await listAll<RepositoryBody>(path(organizationId, 'repositories/'))).map(toRepository)

export async function searchGitHub(organizationId: string, text: string) {
  const { results } = await api<{ results: GitHubRepositoryBody[] }>(path(organizationId, `repositories/search/${query({ q: text })}`))
  return results.map(toGitHubRepository)
}

export async function connectRepository(organizationId: string, input: { name: string; allowsExternalModels: boolean }) {
  const body = { full_name: input.name, allows_external_models: input.allowsExternalModels }
  return toRepository(await api<RepositoryBody>(path(organizationId, 'repositories/'), { method: 'POST', body }))
}

export const syncRepository = (organizationId: string, id: string) => api<RepositoryBody>(path(organizationId, `repositories/${id}/sync/`), { method: 'POST' })
export const readCode = (organizationId: string, id: string) => api<RepositoryBody>(path(organizationId, `repositories/${id}/index/`), { method: 'POST' })

export async function searchCode(organizationId: string, id: string, text: string) {
  type Match = Omit<CodeMatch, 'startLine'> & { start_line: number; end_line: number }
  const body = await api<{ terms: string[]; commit_sha: string; results: Match[] }>(path(organizationId, `repositories/${id}/search/`), { method: 'POST', body: { query: text } })
  return {
    terms: body.terms,
    sha: body.commit_sha,
    matches: body.results.map(({ id: matchId, path: file, symbol, content, start_line }): CodeMatch => ({ id: matchId, path: file, symbol, content, startLine: start_line })),
  }
}

export const disconnectRepository = (organizationId: string, id: string) => api<undefined>(path(organizationId, `repositories/${id}/`), { method: 'DELETE' })
export const setExternalModels = (organizationId: string, input: { id: string; isAllowed: boolean }) =>
  api<RepositoryBody>(path(organizationId, `repositories/${input.id}/`), { method: 'PATCH', body: { allows_external_models: input.isAllowed } })

export const listBranches = async (organizationId: string, id: string) => (await api<{ results: string[] }>(path(organizationId, `repositories/${id}/branches/`))).results

export async function listFiles(organizationId: string, id: string) {
  const { files, is_truncated } = await api<{ files: string[]; is_truncated: boolean }>(path(organizationId, `repositories/${id}/files/`))
  return { files, isTruncated: is_truncated }
}

/** `content` is null for files that are too large or are not text. */
export const getFile = (organizationId: string, id: string, file: string) =>
  api<{ path: string; size: number; content: string | null }>(path(organizationId, `repositories/${id}/file/${query({ path: file })}`))

export async function listCommits(organizationId: string, id: string): Promise<Commit[]> {
  const { results } = await api<{ results: { sha: string; message: string; author: string; avatar_url: string; at: string; html_url: string }[] }>(path(organizationId, `repositories/${id}/commits/`))
  return results.map(({ sha, message, author, avatar_url, at, html_url }) => ({ sha, message, author, avatarUrl: avatar_url, at: Date.parse(at), url: html_url }))
}

interface PullRequestBody {
  number: number
  title: string
  author: string
  avatar_url: string
  branch: string
  status: PullRequest['status']
  is_draft: boolean
  created_at: string
  html_url: string
}

export async function listPullRequests(organizationId: string, id: string): Promise<PullRequest[]> {
  const { results } = await api<{ results: PullRequestBody[] }>(path(organizationId, `repositories/${id}/pull-requests/`))
  return results.map(({ number, title, author, avatar_url, branch, status, is_draft, created_at, html_url }) => ({
    number,
    title,
    author,
    avatarUrl: avatar_url,
    branch,
    status,
    isDraft: is_draft,
    createdAt: Date.parse(created_at),
    url: html_url,
  }))
}

interface WorkflowBody {
  id: string
  number: number
  title: string
  description: string
  repository_id: string
  repository_name: string
  target_branch: string
  status: WorkflowStatus
  created_by: string
  created_by_id: string
  created_at: string
  finished_at: string | null
  /** Empty until agents work on the task. */
  stages?: Workflow['stages']
  events?: Workflow['events']
  pull_request_url?: string
  /** The rest is only sent for a single task. */
  changes?: WorkflowResults['changes']
  results?: Partial<WorkflowResults>
  comments?: Workflow['comments']
  change_hash?: string
  publish_branch?: string
}

const toWorkflow = (body: WorkflowBody): Workflow => ({
  id: body.id,
  number: body.number,
  title: body.title,
  description: body.description,
  repositoryId: body.repository_id,
  repositoryName: body.repository_name,
  branch: body.target_branch,
  status: body.status,
  createdBy: body.created_by,
  createdById: body.created_by_id,
  createdAt: Date.parse(body.created_at),
  finishedAt: body.finished_at ? Date.parse(body.finished_at) : null,
  round: Math.max(1, ...(body.stages ?? []).map(({ round }) => round)),
  stages: body.stages?.length ? body.stages : emptyStages(),
  events: body.events ?? [],
  results: { score: 0, coverage: 0, findings: [], tests: [], testProblem: '', ...body.results, changes: body.changes ?? [] },
  comments: body.comments ?? [],
  changeHash: body.change_hash ?? '',
  publishBranch: body.publish_branch ?? '',
  pullRequestUrl: body.pull_request_url ?? '',
})

export const listWorkflows = async (organizationId: string) => (await listAll<WorkflowBody>(path(organizationId, 'workflows/'))).map(toWorkflow)
export const getWorkflow = async (organizationId: string, id: string) => toWorkflow(await api<WorkflowBody>(path(organizationId, `workflows/${id}/`)))

export async function createWorkflow(organizationId: string, input: { title: string; description: string; repositoryId: string; branch: string }) {
  const body = { title: input.title, description: input.description, repository_id: input.repositoryId, target_branch: input.branch }
  return toWorkflow(await api<WorkflowBody>(path(organizationId, 'workflows/'), { method: 'POST', body }))
}
export const startWorkflow = (organizationId: string, id: string) => api<WorkflowBody>(path(organizationId, `workflows/${id}/start/`), { method: 'POST' })
export const deleteWorkflow = (organizationId: string, id: string) => api<undefined>(path(organizationId, `workflows/${id}/`), { method: 'DELETE' })
export const cancelWorkflow = (organizationId: string, id: string) => api<WorkflowBody>(path(organizationId, `workflows/${id}/cancel/`), { method: 'POST' })

export const decideWorkflow = (organizationId: string, { id, changeHash, ...body }: { id: string; type: Decision; comment: string; changeHash: string }) =>
  api<WorkflowBody>(path(organizationId, `workflows/${id}/decision/`), { method: 'POST', body: { ...body, change_hash: changeHash } })
export const addReviewComment = (organizationId: string, { id, ...body }: { id: string; path: string; body: string }) =>
  api<undefined>(path(organizationId, `workflows/${id}/comments/`), { method: 'POST', body })

export async function listActivity(organizationId: string): Promise<Activity[]> {
  const { results } = await api<{ results: { id: string; action: string; actor_name: string; name: string; target_id: string; created_at: string }[] }>(path(organizationId, 'activity/'))
  return results.map(({ id, action, actor_name, name, target_id, created_at }) => ({ id, action, actor: actor_name, name, targetId: target_id, at: Date.parse(created_at) }))
}

interface LlmBody {
  primary_model: string
  fallback_model: string
  token_budget: number
  has_api_key: boolean
}
const toLlmConfig = (body: LlmBody): LlmConfig => ({ primary: body.primary_model, fallback: body.fallback_model, tokenBudget: body.token_budget, hasApiKey: body.has_api_key })

export const getLlmConfig = async (organizationId: string) => toLlmConfig(await api<LlmBody>(path(organizationId, 'settings/models/')))
export const updateLlmConfig = (organizationId: string, input: LlmConfig) =>
  api<LlmBody>(path(organizationId, 'settings/models/'), { method: 'PATCH', body: { primary_model: input.primary, fallback_model: input.fallback, token_budget: input.tokenBudget } })

interface AgentBody {
  key: AgentConfig['key']
  is_enabled: boolean
  is_required: boolean
  model: string
  max_steps: number
}
export async function listAgents(organizationId: string): Promise<AgentConfig[]> {
  const { results } = await api<{ results: AgentBody[] }>(path(organizationId, 'settings/agents/'))
  return results.map(({ key, is_enabled, is_required, model, max_steps }) => ({ key, isEnabled: is_enabled, isRequired: is_required, model, maxSteps: max_steps }))
}
export const updateAgent = (organizationId: string, { key, isEnabled, model, maxSteps }: { key: AgentConfig['key'] } & Partial<AgentConfig>) =>
  api<AgentBody>(path(organizationId, `settings/agents/${key}/`), { method: 'PATCH', body: { is_enabled: isEnabled, model, max_steps: maxSteps } })

interface McpBody {
  id: string
  name: string
  endpoint: string
  is_enabled: boolean
}
export const listMcpServers = async (organizationId: string): Promise<McpServer[]> =>
  (await listAll<McpBody>(path(organizationId, 'settings/mcp-servers/'))).map(({ id, name, endpoint, is_enabled }) => ({ id, name, endpoint, isEnabled: is_enabled }))
export const addMcpServer = (organizationId: string, input: { name: string; endpoint: string }) => api<McpBody>(path(organizationId, 'settings/mcp-servers/'), { method: 'POST', body: input })
export const removeMcpServer = (organizationId: string, id: string) => api<undefined>(path(organizationId, `settings/mcp-servers/${id}/`), { method: 'DELETE' })
export const setMcpEnabled = (organizationId: string, input: { id: string; isEnabled: boolean }) =>
  api<McpBody>(path(organizationId, `settings/mcp-servers/${input.id}/`), { method: 'PATCH', body: { is_enabled: input.isEnabled } })

interface NotificationBody {
  id: string
  organization_id: string
  title: string
  text: string
  link: string
  read_at: string | null
  created_at: string
}
/** Notifications belong to the person, across all of their organizations. */
export async function listNotifications(): Promise<AppNotification[]> {
  const { results } = await api<{ results: NotificationBody[] }>('/notifications/')
  return results.map(({ id, organization_id, title, text, link, read_at, created_at }) => ({ id, organizationId: organization_id, title, text, link, isRead: read_at !== null, at: Date.parse(created_at) }))
}
export const markNotificationsRead = () => api<undefined>('/notifications/read/', { method: 'POST' })
