import type { WorkflowStatus } from '@/types/workspace'

/** What a person can change before the plan starts. */
export interface PlanTaskDraft {
  title: string
  description: string
  /** The part of the project text this task comes from. */
  source: string
}

export interface PlanTask extends PlanTaskDraft {
  id: string
  status: 'waiting' | 'started' | 'done' | 'skipped'
  /** Null before the task starts, and after someone deleted it. */
  workflowId: string | null
  workflowStatus: WorkflowStatus | null
  pullRequestUrl: string
  /** The pull request was closed without merging. */
  isClosed: boolean
  isStuck: boolean
}

export interface Plan {
  id: string
  name: string
  description: string
  documents: string[]
  repositoryId: string
  repositoryName: string
  createdBy: string
  createdById: string
  createdAt: number
  status: 'writing' | 'ready' | 'failed' | 'active' | 'completed'
  summary: string
  error: string
  tasks: PlanTask[]
}
