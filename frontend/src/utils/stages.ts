import {
  BookOpen,
  Braces,
  ClipboardList,
  FlaskConical,
  FolderSearch,
  GitPullRequest,
  ListTree,
  ScanSearch,
  ShieldCheck,
  UserCheck,
  type LucideIcon,
} from 'lucide-react'
import type { StageKey } from '@/types/workspace'

interface StageInfo {
  label: string
  agent: string
  icon: LucideIcon
  duty: string
  tools: string[]
}

export const STAGES: Record<StageKey, StageInfo> = {
  requirements: {
    label: 'Requirement analysis',
    agent: 'Requirement Analyst',
    icon: ClipboardList,
    duty: 'Turning the request into acceptance criteria.',
    tools: ['Repository search'],
  },
  repository: {
    label: 'Repository analysis',
    agent: 'Repository Analyst',
    icon: FolderSearch,
    duty: 'Finding the code and conventions that matter for this change.',
    tools: ['GitHub MCP', 'Repository search'],
  },
  planning: {
    label: 'Planning',
    agent: 'Planner',
    icon: ListTree,
    duty: 'Breaking the work into ordered tasks.',
    tools: ['Repository search'],
  },
  development: {
    label: 'Development',
    agent: 'Developer',
    icon: Braces,
    duty: 'Writing the code changes in a disposable workspace.',
    tools: ['GitHub MCP', 'Filesystem MCP', 'Repository search'],
  },
  testing: {
    label: 'Testing',
    agent: 'Tester',
    icon: FlaskConical,
    duty: 'Writing tests and running them in an isolated container.',
    tools: ['Testing MCP', 'Python sandbox'],
  },
  review: {
    label: 'Code review',
    agent: 'Code Reviewer',
    icon: ScanSearch,
    duty: 'Checking for bugs, weak error handling and missing coverage.',
    tools: ['Code quality MCP', 'Filesystem MCP'],
  },
  security: {
    label: 'Security analysis',
    agent: 'Security',
    icon: ShieldCheck,
    duty: 'Scanning the change for vulnerabilities and secrets.',
    tools: ['Security MCP', 'Bandit'],
  },
  documentation: {
    label: 'Documentation',
    agent: 'Documentation',
    icon: BookOpen,
    duty: 'Updating docstrings and guides to match the change.',
    tools: ['Filesystem MCP'],
  },
  approval: {
    label: 'Human approval',
    agent: 'You',
    icon: UserCheck,
    duty: 'Nothing reaches GitHub until you approve this exact change.',
    tools: [],
  },
  pull_request: {
    label: 'Pull request',
    agent: 'Publisher',
    icon: GitPullRequest,
    duty: 'Creating the branch, commit and pull request.',
    tools: ['GitHub MCP'],
  },
}

export const STAGE_ORDER = Object.keys(STAGES) as StageKey[]
