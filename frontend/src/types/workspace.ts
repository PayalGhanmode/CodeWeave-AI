export type StageKey =
  | 'requirements'
  | 'repository'
  | 'planning'
  | 'development'
  | 'testing'
  | 'review'
  | 'security'
  | 'documentation'
  | 'approval'
  | 'pull_request'

export type StageStatus = 'waiting' | 'running' | 'completed' | 'failed' | 'cancelled'
export type WorkflowStatus = 'queued' | 'running' | 'awaiting_approval' | 'drafted' | 'completed' | 'failed' | 'rejected' | 'cancelled'
export type Severity = 'critical' | 'major' | 'minor'
export type Risk = 'low' | 'medium' | 'high'
export type Decision = 'approve' | 'reject' | 'request_changes'

export interface StageRun {
  round: number
  status: 'completed' | 'failed'
  durationMs: number
  tokens: number
  summary: string
}

export interface LogLine {
  at: number
  text: string
}

export interface Stage {
  key: StageKey
  status: StageStatus
  round: number
  elapsedMs: number
  /** From 0 to 1. */
  progress: number
  tokens: number
  log: LogLine[]
  /** Earlier finished attempts, oldest first. */
  runs: StageRun[]
}

export interface WorkflowEvent {
  id: number
  at: number
  stage: StageKey | 'supervisor'
  tone: 'info' | 'success' | 'error' | 'waiting'
  text: string
}

export interface FileChange {
  path: string
  language: string
  summary: string
  before: string
  after: string
}

export interface Finding {
  id: string
  source: 'review' | 'security'
  severity: Severity
  title: string
  detail: string
  suggestion: string
  path: string
  line: number
}

export interface TestCase {
  name: string
  file: string
  status: 'passed' | 'failed'
  durationMs: number
  message?: string
}

export interface ReviewComment {
  id: string
  path: string
  author: string
  body: string
  at: number
}

export interface WorkflowResults {
  score: number
  coverage: number
  changes: FileChange[]
  findings: Finding[]
  tests: TestCase[]
  /** Why there is no usable test result. Empty when the tests ran. */
  testProblem: string
}

export interface Workflow {
  id: string
  /** Counts up within one organization. */
  number: number
  title: string
  description: string
  repositoryId: string
  repositoryName: string
  branch: string
  createdBy: string
  createdById: string
  createdAt: number
  finishedAt: number | null
  status: WorkflowStatus
  round: number
  stages: Stage[]
  events: WorkflowEvent[]
  results: WorkflowResults
  comments: ReviewComment[]
  /** Stands for this exact change, so that an approval cannot count for another one. */
  changeHash: string
  publishBranch: string
  /** Empty until the pull request is open. */
  pullRequestUrl: string
}

export interface GitHubRepository {
  /** Owner and name, such as django/django. */
  name: string
  description: string
  avatarUrl: string
  url: string
  language: string
  stars: number
  pushedAt: number | null
}

export interface Repository extends GitHubRepository {
  id: string
  defaultBranch: string
  /** GitHub counts issues and pull requests together. */
  openIssues: number
  syncedAt: number
  allowsExternalModels: boolean
  index: CodeIndex
}

/** The stored copy of the code that can be searched. */
export interface CodeIndex {
  status: 'none' | 'queued' | 'running' | 'ready' | 'failed'
  error: string
  /** Null until the code was read for the first time. */
  readAt: number | null
  sha: string
  files: number
  isPartial: boolean
}

export interface CodeMatch {
  id: number
  path: string
  symbol: string
  content: string
  startLine: number
}

export interface Commit {
  sha: string
  message: string
  author: string
  avatarUrl: string
  at: number
  url: string
}

export interface PullRequest {
  number: number
  title: string
  author: string
  avatarUrl: string
  branch: string
  status: 'open' | 'merged' | 'closed'
  isDraft: boolean
  createdAt: number
  url: string
}

export interface Activity {
  id: string
  action: string
  actor: string
  /** What the action was about, such as a repository or a person. */
  name: string
  targetId: string
  at: number
}

export interface McpServer {
  id: string
  name: string
  endpoint: string
  isEnabled: boolean
}

export interface AgentConfig {
  key: Exclude<StageKey, 'approval' | 'pull_request'>
  isEnabled: boolean
  isRequired: boolean
  /** Empty means the organization's main model. */
  model: string
  maxSteps: number
}

export interface LlmConfig {
  primary: string
  /** Empty means waiting instead of switching. */
  fallback: string
  tokenBudget: number
  hasApiKey: boolean
}

export interface AppNotification {
  id: string
  organizationId: string
  title: string
  text: string
  at: number
  link: string
  isRead: boolean
}
