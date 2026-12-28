import type { Commit } from '@/types/workspace'

export const RANGES = [
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
] as const
export type Range = (typeof RANGES)[number]['value']

/** GitHub sends at most this many commits at once. */
const COMMIT_LIMIT = 100

function startOfDay(at: number, offset = 0) {
  const date = new Date(at)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset).getTime()
}

/** One row per day, including days without anything. */
export function countPerDay(times: number[], days: number, now: number) {
  const counts = Map.groupBy(times, (at) => startOfDay(at))
  return Array.from({ length: days }, (_, index) => {
    const day = startOfDay(now, index - days + 1)
    return { day, count: counts.get(day)?.length ?? 0 }
  })
}

/** The first day for which every repository's commits are complete. Earlier days would look too quiet. */
export function completeSince(lists: Commit[][]) {
  const starts = lists.map((commits) => (commits.length < COMMIT_LIMIT ? 0 : startOfDay(Math.min(...commits.map(({ at }) => at)), 1)))
  return Math.max(0, ...starts)
}

export function topAuthors(commits: Commit[], limit: number) {
  const byAuthor = Map.groupBy(commits, ({ author }) => author)
  return [...byAuthor]
    .map(([name, own]) => ({ name, count: own.length, avatarUrl: own[0]?.avatarUrl ?? '' }))
    .toSorted((a, b) => b.count - a.count)
    .slice(0, limit)
}
