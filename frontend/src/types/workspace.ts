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
export type WorkflowStatus = 'running' | 'awaiting_approval' | 'completed' | 'failed' | 'rejected' | 'cancelled'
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
}

export interface Workflow {
  id: string
  title: string
  description: string
  repositoryId: string
  repositoryName: string
  branch: string
  createdBy: string
  createdAt: number
  finishedAt: number | null
  status: WorkflowStatus
  round: number
  stages: Stage[]
  events: WorkflowEvent[]
  results: WorkflowResults
  comments: ReviewComment[]
  decision: { type: Decision; comment: string; at: number } | null
  pullRequest: number | null
  /** How many rounds of tests fail before they pass. Only used by the simulator. */
  failingRounds: number
}

export interface RepositoryFile {
  path: string
  language: string
  content: string
}

export interface Repository {
  id: string
  name: string
  description: string
  language: string
  isPrivate: boolean
  defaultBranch: string
  branches: { name: string; updatedAt: number }[]
  index: { status: 'indexed' | 'indexing'; progress: number; files: number; commit: string; at: number }
  health: { tests: number; openFindings: number; docs: number }
  allowsExternalModels: boolean
  files: RepositoryFile[]
}

export interface AvailableRepository {
  name: string
  description: string
  language: string
  isPrivate: boolean
}

export interface PullRequest {
  number: number
  title: string
  repositoryName: string
  branch: string
  status: 'open' | 'merged' | 'closed'
  additions: number
  deletions: number
  createdAt: number
  workflowId: string | null
}

export interface DailyUsage {
  day: number
  completed: number
  failed: number
  inputTokens: number
  outputTokens: number
  minutes: number
}

export interface McpServer {
  id: string
  name: string
  description: string
  endpoint: string
  builtIn: boolean
  enabled: boolean
  tools: { name: string; description: string; needsApproval: boolean; enabled: boolean }[]
}

export interface AgentConfig {
  key: string
  name: string
  duty: string
  enabled: boolean
  required: boolean
  model: string
  maxSteps: number
}

export interface LlmConfig {
  primary: string
  fallback: string
  embedding: string
  tokenBudget: number
}

export interface AppNotification {
  id: string
  title: string
  text: string
  at: number
  link: string
  isRead: boolean
}
