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
import { TONES, type Tone } from '@/utils/tones'

interface StageInfo {
  label: string
  /** For tight spaces. */
  short: string
  agent: string
  icon: LucideIcon
  tone: Tone
  duty: string
  tools: string[]
  /** What it receives, and what it passes to the next stage. */
  input: string
  output: string
}

export const STAGES: Record<StageKey, StageInfo> = {
  requirements: {
    label: 'Requirement analysis',
    short: 'Specify',
    agent: 'Requirement Analyst',
    icon: ClipboardList,
    tone: TONES.orange,
    duty: 'Turning the request into acceptance criteria.',
    tools: [],
    input: 'Your request, in your own words.',
    output: 'A short specification with checks that say when the work is done.',
  },
  repository: {
    label: 'Repository analysis',
    short: 'Explore',
    agent: 'Repository Analyst',
    icon: FolderSearch,
    tone: TONES.cyan,
    duty: 'Finding the code and conventions that matter for this change.',
    tools: ['GitHub', 'Repository search'],
    input: 'The specification and an index of your code.',
    output: 'The files that matter, with the exact lines behind each finding.',
  },
  planning: {
    label: 'Planning',
    short: 'Plan',
    agent: 'Planner',
    icon: ListTree,
    tone: TONES.blue,
    duty: 'Breaking the work into ordered tasks.',
    tools: [],
    input: 'The specification and the repository report.',
    output: 'Ordered tasks that say what depends on what.',
  },
  development: {
    label: 'Development',
    short: 'Build',
    agent: 'Developer',
    icon: Braces,
    tone: TONES.violet,
    duty: 'Writing the code changes and their tests.',
    tools: ['Secret check', 'Python syntax check'],
    input: 'The plan, and any failures from earlier rounds.',
    output: 'A proposed change. Your repository is never edited directly.',
  },
  testing: {
    label: 'Testing',
    short: 'Test',
    agent: 'Tester',
    icon: FlaskConical,
    tone: TONES.green,
    duty: 'Running the tests in an isolated container without internet.',
    tools: ['pytest', 'Isolated container'],
    input: 'The proposed change.',
    output: 'Test results. Failures go back to the Developer, up to three rounds.',
  },
  review: {
    label: 'Code review',
    short: 'Review',
    agent: 'Code Reviewer',
    icon: ScanSearch,
    tone: TONES.pink,
    duty: 'Checking for bugs, weak error handling and missing coverage.',
    tools: [],
    input: 'The change, once its tests pass.',
    output: 'Findings with a severity, a file and a line.',
  },
  security: {
    label: 'Security analysis',
    short: 'Secure',
    agent: 'Security',
    icon: ShieldCheck,
    tone: TONES.coral,
    duty: 'Scanning the change for vulnerabilities and secrets.',
    tools: ['Bandit'],
    input: 'The same change, after the code review.',
    output: 'Vulnerabilities and leaked secrets, if there are any.',
  },
  documentation: {
    label: 'Documentation',
    short: 'Document',
    agent: 'Documentation',
    icon: BookOpen,
    tone: TONES.teal,
    duty: 'Updating the README and guides to match the change.',
    tools: [],
    input: 'The reviewed change.',
    output: 'Updated documentation that travels with the code.',
  },
  approval: {
    label: 'Human approval',
    short: 'Approve',
    agent: 'You',
    icon: UserCheck,
    tone: TONES.gold,
    duty: 'Nothing reaches GitHub until you approve this exact change.',
    tools: [],
    input: 'The diff, the tests, the findings and the risk, on one page.',
    output: 'Your decision: approve, ask for changes, or reject.',
  },
  pull_request: {
    label: 'Pull request',
    short: 'Publish',
    agent: 'Publisher',
    icon: GitPullRequest,
    tone: TONES.indigo,
    duty: 'Creating the branch, commit and pull request.',
    tools: ['GitHub'],
    input: 'Your approval of this exact change.',
    output: 'A branch, a commit and a pull request for your team to merge.',
  },
}

export const STAGE_ORDER = Object.keys(STAGES) as StageKey[]
