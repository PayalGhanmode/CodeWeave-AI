import { BookOpen, ChartColumn, FolderGit2, GitPullRequest, House, Settings, SquarePen, UserCheck, Workflow, type LucideIcon } from 'lucide-react'

export interface NavigationItem {
  to: string
  label: string
  icon: LucideIcon
  isExact?: boolean
  /** Marks the link for the guided tour. */
  tour?: string
}

export const NEW_TASK: NavigationItem = { to: '/app/tasks/new', label: 'New task', icon: SquarePen }

export const NAVIGATION: { title: string | null; items: NavigationItem[] }[] = [
  {
    title: null,
    items: [
      { to: '/app', label: 'Dashboard', icon: House, isExact: true },
      { to: '/app/approvals', label: 'Approvals', icon: UserCheck, tour: 'approvals' },
    ],
  },
  {
    title: 'Work',
    items: [
      { to: '/app/workflows', label: 'Workflows', icon: Workflow, tour: 'workflows' },
      { to: '/app/pull-requests', label: 'Pull requests', icon: GitPullRequest },
      { to: '/app/repositories', label: 'Repositories', icon: FolderGit2, tour: 'repositories' },
    ],
  },
  {
    title: 'Workspace',
    items: [
      { to: '/app/analytics', label: 'Analytics', icon: ChartColumn },
      { to: '/app/settings', label: 'Settings', icon: Settings },
      { to: '/app/guide', label: 'Guide', icon: BookOpen },
    ],
  },
]
