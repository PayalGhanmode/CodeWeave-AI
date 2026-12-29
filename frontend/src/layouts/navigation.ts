import { BookOpen, ChartColumn, FolderGit2, GitPullRequest, House, ListChecks, Map as MapIcon, Settings, SquarePen, UserCheck, type LucideIcon } from 'lucide-react'
import { TONES, type Tone } from '@/utils/tones'

export interface NavigationItem {
  to: string
  label: string
  icon: LucideIcon
  tone: Tone
  isExact?: boolean
  /** Marks the link for the guided tour. */
  tour?: string
}

export const NEW_TASK: NavigationItem = { to: '/app/tasks/new', label: 'New task', icon: SquarePen, tone: TONES.violet }

export const NAVIGATION: { title: string | null; items: NavigationItem[] }[] = [
  {
    title: null,
    items: [
      { to: '/app', label: 'Dashboard', icon: House, tone: TONES.violet, isExact: true },
      { to: '/app/approvals', label: 'Approvals', icon: UserCheck, tone: TONES.gold, tour: 'approvals' },
    ],
  },
  {
    title: 'Work',
    items: [
      { to: '/app/plans', label: 'Project plan', icon: MapIcon, tone: TONES.blue },
      { to: '/app/workflows', label: 'Tasks', icon: ListChecks, tone: TONES.orange, tour: 'workflows' },
      { to: '/app/pull-requests', label: 'Pull requests', icon: GitPullRequest, tone: TONES.indigo },
      { to: '/app/repositories', label: 'Repositories', icon: FolderGit2, tone: TONES.cyan, tour: 'repositories' },
    ],
  },
  {
    title: 'Workspace',
    items: [
      { to: '/app/analytics', label: 'Analytics', icon: ChartColumn, tone: TONES.green },
      { to: '/app/settings', label: 'Settings', icon: Settings, tone: TONES.pink },
      { to: '/app/guide', label: 'Guide', icon: BookOpen, tone: TONES.teal },
    ],
  },
]
