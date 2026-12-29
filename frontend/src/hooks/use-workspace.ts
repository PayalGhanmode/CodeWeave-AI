import { useMutation, useQueries, useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useOrganizations } from '@/hooks/use-organizations'
import * as plans from '@/services/plans'
import * as workspace from '@/services/workspace'
import type { Repository, Workflow } from '@/types/workspace'

/** How often open screens ask for changes made by other people. */
const LIVE = { refetchInterval: 15_000 }
/** Follows agents closely while they work. */
const followAgents = ({ state }: { state: { data: Workflow | undefined } }) => (state.data?.status === 'running' ? 2_000 : 5_000)
/** GitHub data changes slowly, and every request counts against a limit. */
const GITHUB = { staleTime: 5 * 60_000, retry: false }

function useWorkspaceQuery<T>(name: string, load: (organizationId: string) => Promise<T>, options: { refetchInterval?: number | ((query: { state: { data: T | undefined } }) => number | false); retry?: boolean; enabled?: boolean } = {}) {
  const { current } = useOrganizations()
  const id = current?.id
  return useQuery({ ...options, queryKey: ['workspace', id, name], queryFn: () => load(id ?? ''), enabled: id !== undefined && options.enabled !== false })
}

export const isReading = ({ index }: Repository) => index.status === 'queued' || index.status === 'running'

/** Asks often while code is being read, so that the result appears by itself. */
export const useRepositories = () => useWorkspaceQuery('repositories', workspace.listRepositories, { refetchInterval: ({ state }) => (state.data?.some(isReading) ? 2_000 : false) })
export const useWorkflows = () => useWorkspaceQuery('workflows', workspace.listWorkflows, LIVE)
export const useWorkflow = (id: string) => useWorkspaceQuery(`workflow ${id}`, (organizationId) => workspace.getWorkflow(organizationId, id), { refetchInterval: followAgents, retry: false })
export const usePlans = () => useWorkspaceQuery('plans', plans.listPlans, LIVE)
export const usePlan = (id: string) => useWorkspaceQuery(`plan ${id}`, (organizationId) => plans.getPlan(organizationId, id), { refetchInterval: ({ state }) => (state.data?.status === 'writing' ? 2_000 : 5_000), retry: false })
export const useActivity = () => useWorkspaceQuery('activity', workspace.listActivity, LIVE)
export const useMcpServers = () => useWorkspaceQuery('servers', workspace.listMcpServers)
export const useAgents = () => useWorkspaceQuery('agents', workspace.listAgents)
export const useLlmConfig = () => useWorkspaceQuery('llm', workspace.getLlmConfig)
export const useNotifications = () => useQuery({ queryKey: ['notifications'], queryFn: workspace.listNotifications, ...LIVE })

/** What the signed-in person may do in the current organization. The API checks this too. */
export function useAccess() {
  const role = useOrganizations().current?.role
  return { canWork: role !== undefined && role !== 'viewer', canManage: role === 'owner' || role === 'admin' }
}

export function useGitHubSearch(text: string) {
  const id = useOrganizations().current?.id
  return useQuery({ ...GITHUB, queryKey: ['github', 'search', text], queryFn: () => workspace.searchGitHub(id ?? '', text), enabled: id !== undefined && text.length > 1 })
}

/** Live data about one repository. */
function useRepositoryQuery<T>(repositoryId: string, name: string, load: (organizationId: string, id: string) => Promise<T>, isEnabled = true) {
  const id = useOrganizations().current?.id
  return useQuery({ ...GITHUB, queryKey: ['github', repositoryId, name], queryFn: () => load(id ?? '', repositoryId), enabled: id !== undefined && repositoryId !== '' && isEnabled })
}
export const useBranches = (id: string) => useRepositoryQuery(id, 'branches', workspace.listBranches)
export const useFiles = (id: string) => useRepositoryQuery(id, 'files', workspace.listFiles)
export const useFile = (id: string, path: string | undefined) => useRepositoryQuery(id, `file ${path}`, (organizationId) => workspace.getFile(organizationId, id, path ?? ''), path !== undefined)
/** The commit is part of the name, so that new code is searched again. */
export const useCodeSearch = ({ id, index }: Repository, text: string) =>
  useRepositoryQuery(id, `code ${index.sha} ${text}`, (organizationId) => workspace.searchCode(organizationId, id, text), text !== '')

function combine<T>(repositories: Repository[], results: UseQueryResult<T[]>[]) {
  const failed = results.findIndex(({ error }) => error)
  return {
    items: results.flatMap(({ data = [] }, index) => {
      const repository = repositories[index]
      return repository ? [{ repository, data }] : []
    }),
    isPending: results.some(({ isPending }) => isPending),
    error: failed === -1 ? null : `${repositories[failed]?.name}: ${results[failed]?.error?.message}`,
  }
}

/** The same kind of data from several repositories. One failure does not hide the others. */
export function useCommits(repositories: Repository[]) {
  const id = useOrganizations().current?.id ?? ''
  return useQueries({
    queries: repositories.map((repository) => ({ ...GITHUB, queryKey: ['github', repository.id, 'commits'], queryFn: () => workspace.listCommits(id, repository.id) })),
    combine: (results) => combine(repositories, results),
  })
}
export function usePullRequests(repositories: Repository[]) {
  const id = useOrganizations().current?.id ?? ''
  return useQueries({
    queries: repositories.map((repository) => ({ ...GITHUB, queryKey: ['github', repository.id, 'pull-requests'], queryFn: () => workspace.listPullRequests(id, repository.id) })),
    combine: (results) => combine(repositories, results),
  })
}

/** Runs a change in the current organization, reports the outcome and refreshes what is on screen. */
export function useAction<Input, Output>(action: (organizationId: string, input: Input) => Promise<Output>, success?: string) {
  const queryClient = useQueryClient()
  const id = useOrganizations().current?.id
  return useMutation({
    mutationFn: async (input: Input) => {
      if (!id) throw new Error('Choose an organization first.')
      return action(id, input)
    },
    onSuccess: () => {
      if (success) toast.success(success)
      return queryClient.invalidateQueries({ queryKey: ['workspace', id] })
    },
    onError: (error) => toast.error(error.message),
  })
}

export function useMarkNotificationsRead() {
  const queryClient = useQueryClient()
  return useMutation({ mutationFn: workspace.markNotificationsRead, onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }) })
}

export function useSyncRepository(repositoryId: string) {
  const queryClient = useQueryClient()
  const sync = useAction(workspace.syncRepository, 'Up to date with GitHub')
  return { ...sync, run: () => sync.mutate(repositoryId, { onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['github', repositoryId] }) }) }
}
