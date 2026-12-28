import type { Finding, Risk, Stage, StageKey, Workflow } from '@/types/workspace'
import { countChanges } from '@/utils/diff'
import { STAGE_ORDER } from '@/utils/stages'

/** The stages of a task that no agent has worked on yet. */
export const emptyStages = (): Stage[] => STAGE_ORDER.map((key) => ({ key, status: 'waiting', round: 1, elapsedMs: 0, progress: 0, tokens: 0, log: [], runs: [] }))

export const getStage = (workflow: Pick<Workflow, 'stages'>, key: StageKey) => {
  const stage = workflow.stages.find((item) => item.key === key)
  if (!stage) throw new Error(`Workflow has no ${key} stage`)
  return stage
}

export const totalTokens = (workflow: Workflow) =>
  workflow.stages.reduce((sum, stage) => sum + stage.tokens + stage.runs.reduce((all, run) => all + run.tokens, 0), 0)

/** Time agents spent working. Parallel stages count once, and waiting for a person does not count. */
export function activeTime(workflow: Workflow) {
  return workflow.stages.reduce((sum, stage) => {
    if (stage.key === 'approval') return sum
    const own = stage.elapsedMs + stage.runs.reduce((all, run) => all + run.durationMs, 0)
    if (stage.key !== 'security') return sum + own
    const review = getStage(workflow, 'review')
    const reviewTime = review.elapsedMs + review.runs.reduce((all, run) => all + run.durationMs, 0)
    return sum + Math.max(0, own - reviewTime)
  }, 0)
}

export const hasStarted = (workflow: Workflow) => workflow.stages.some(({ status }) => status !== 'waiting')

/** The stage a person most likely wants to see. */
export function focusStage(workflow: Workflow): StageKey {
  const running = workflow.stages.find((stage) => stage.status === 'running')
  const failed = workflow.stages.find((stage) => stage.status === 'failed')
  const done = workflow.stages.filter((stage) => stage.status === 'completed')
  return (running ?? failed ?? done.at(-1))?.key ?? 'requirements'
}

export const hasFinished = (workflow: Workflow, key: StageKey) => {
  const stage = getStage(workflow, key)
  return stage.status === 'completed' || stage.runs.length > 0
}

export const countBySeverity = (findings: Finding[]) => ({
  critical: findings.filter(({ severity }) => severity === 'critical').length,
  major: findings.filter(({ severity }) => severity === 'major').length,
  minor: findings.filter(({ severity }) => severity === 'minor').length,
})

export function assessRisk({ results }: Workflow): { level: Risk; reasons: string[] } {
  const { critical, major } = countBySeverity(results.findings)
  const securityIssues = results.findings.filter(({ source, severity }) => source === 'security' && severity !== 'minor').length
  const failing = results.tests.filter(({ status }) => status === 'failed').length
  const sensitive = results.changes.filter(({ path }) => /auth|payment|settings/.test(path)).length
  const reasons: string[] = []
  if (securityIssues) reasons.push(`${securityIssues} serious security ${securityIssues === 1 ? 'finding is' : 'findings are'} still open`)
  if (failing) reasons.push(`${failing} ${failing === 1 ? 'test fails' : 'tests fail'}`)
  if (sensitive) reasons.push('Touches sign-in, payment or settings code')
  if (reasons.length === 0) reasons.push('All tests pass and no serious findings are open')
  const level = critical || securityIssues || failing ? 'high' : major || sensitive ? 'medium' : 'low'
  return { level, reasons }
}

export const changeTotals = (workflow: Workflow) =>
  workflow.results.changes.reduce(
    (sum, { before, after }) => {
      const { additions, deletions } = countChanges(before, after)
      return { additions: sum.additions + additions, deletions: sum.deletions + deletions }
    },
    { additions: 0, deletions: 0 },
  )
