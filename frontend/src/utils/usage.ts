import type { DailyUsage } from '@/types/workspace'

export const RANGES = [
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
] as const
export type Range = (typeof RANGES)[number]['value']

export function summarize(days: DailyUsage[]) {
  const sum = (pick: (day: DailyUsage) => number) => days.reduce((total, day) => total + pick(day), 0)
  const completed = sum((day) => day.completed)
  const failed = sum((day) => day.failed)
  const runs = completed + failed
  return {
    completed,
    failed,
    tokens: sum((day) => day.inputTokens + day.outputTokens),
    successRate: runs ? (completed / runs) * 100 : 0,
    minutes: runs ? sum((day) => day.minutes * (day.completed + day.failed)) / runs : 0,
  }
}

/** The chosen period and the equally long period before it. */
export function comparePeriods(usage: DailyUsage[], range: Range) {
  const length = Number(range)
  const days = usage.slice(-length)
  return { days, current: summarize(days), previous: summarize(usage.slice(-2 * length, -length)) }
}

/** Combines every `size` days into one, so long periods stay readable. */
export function groupDays(days: DailyUsage[], size: number): DailyUsage[] {
  const groups: DailyUsage[] = []
  for (let end = days.length; end > 0; end -= size) {
    const group = days.slice(Math.max(0, end - size), end)
    const first = group[0]
    if (!first) continue
    const total = (key: 'completed' | 'failed' | 'inputTokens' | 'outputTokens') => group.reduce((sum, day) => sum + day[key], 0)
    groups.unshift({
      day: first.day,
      completed: total('completed'),
      failed: total('failed'),
      inputTokens: total('inputTokens'),
      outputTokens: total('outputTokens'),
      minutes: summarize(group).minutes,
    })
  }
  return groups
}
