import { useQuery } from '@tanstack/react-query'
import { useOrganizations } from '@/hooks/use-organizations'
import { useRepositories, useWorkflows } from '@/hooks/use-workspace'
import { listMembers } from '@/services/organizations'

export interface GettingStartedStep {
  title: string
  text: string
  action: string
  to: string
  isDone: boolean
}

/** The first steps, ticked off by what is really in the workspace. */
export function useGettingStarted() {
  const id = useOrganizations().current?.id
  const repositories = useRepositories()
  const workflows = useWorkflows()
  const members = useQuery({ queryKey: ['workspace', id, 'team'], queryFn: () => listMembers(id ?? '', null), enabled: id !== undefined })

  const all = repositories.data ?? []
  const first = all[0]
  const steps: GettingStartedStep[] = [
    {
      title: 'Connect a repository',
      text: 'Paste a GitHub link or search by username. Any public repository works, and nothing in it is changed.',
      action: 'Connect repository',
      to: '/app/repositories/connect',
      isDone: all.length > 0,
    },
    {
      title: 'Decide what AI may read',
      text: 'Agents can only work on code you have opened to AI models. You choose this for each repository.',
      action: 'Review access',
      to: first ? `/app/repositories/${first.id}` : '/app/repositories',
      isDone: all.some(({ allowsExternalModels }) => allowsExternalModels),
    },
    {
      title: 'Describe your first task',
      text: 'Say what should change and how you would check it. Your task is saved and joins the queue.',
      action: 'Create a task',
      to: '/app/tasks/new',
      isDone: (workflows.data?.length ?? 0) > 0,
    },
    {
      title: 'Bring in a teammate',
      text: 'Teammates see the same tasks and repositories. They need a CodeWeave account first.',
      action: 'Add a member',
      to: '/app/settings/members',
      isDone: (members.data?.results.length ?? 0) > 1,
    },
  ]
  return {
    steps,
    done: steps.filter(({ isDone }) => isDone).length,
    isReady: repositories.isSuccess && workflows.isSuccess && members.isSuccess,
  }
}
