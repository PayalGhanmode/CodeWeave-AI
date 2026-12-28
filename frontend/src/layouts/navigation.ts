import {
  ChartColumn,
  CirclePlus,
  FolderGit2,
  GitPullRequest,
  House,
  Settings,
  UserCheck,
  Workflow,
  type LucideIcon,
} from 'lucide-react'

export interface NavigationItem {
  to: string
  label: string
  icon: LucideIcon
  isExact?: boolean
}

export const NAVIGATION: NavigationItem[] = [
  { to: '/app', label: 'Dashboard', icon: House, isExact: true },
  { to: '/app/repositories', label: 'Repositories', icon: FolderGit2 },
  { to: '/app/tasks/new', label: 'New Task', icon: CirclePlus },
  { to: '/app/workflows', label: 'Workflows', icon: Workflow },
  { to: '/app/approvals', label: 'Approvals', icon: UserCheck },
  { to: '/app/pull-requests', label: 'Pull Requests', icon: GitPullRequest },
  { to: '/app/analytics', label: 'Analytics', icon: ChartColumn },
  { to: '/app/settings', label: 'Settings', icon: Settings },
]
