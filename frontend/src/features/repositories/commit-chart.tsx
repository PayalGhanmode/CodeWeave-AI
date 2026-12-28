import { ChartCard, type Series } from '@/components/charts/chart-card'
import { StackedBars } from '@/components/charts/time-charts'
import { Alert } from '@/components/ui/alert'
import { useCommits } from '@/hooks/use-workspace'
import type { Repository } from '@/types/workspace'
import { completeSince, countPerDay } from '@/utils/activity'
import { formatDate, plural } from '@/utils/format'

const SERIES: Series[] = [{ key: 'count', label: 'Commits', color: 'var(--color-series-1)' }]

/** Real commits per day, read from GitHub. */
export function CommitChart({ repositories, days, now }: { repositories: Repository[]; days: number; now: number }) {
  const { items, isPending, error } = useCommits(repositories)
  const lists = items.map(({ data }) => data)
  const since = completeSince(lists)
  const rows = countPerDay(
    lists.flat().map(({ at }) => at),
    days,
    now,
  ).filter(({ day }) => day >= since)
  const total = rows.reduce((sum, { count }) => sum + count, 0)
  const isShortened = rows.length < days
  const note = isPending
    ? 'Reading from GitHub'
    : rows.length === 0
      ? 'More than 100 commits today. GitHub only shares the latest 100.'
      : `${plural(total, 'commit')} ${isShortened ? `since ${formatDate(rows[0]?.day ?? now)}, as far back as the latest 100 per repository go` : `in the last ${days} days`}`

  return (
    <div className="space-y-3">
      {error && <Alert>{error}</Alert>}
      <ChartCard title="Commits" note={note} series={SERIES} rows={rows} rowLabel={({ day }) => formatDate(day)} value={({ count }) => String(count)}>
        {isPending ? <div role="status" aria-label="Loading commits" className="h-full animate-pulse rounded-lg bg-raised/50" /> : <StackedBars rows={rows} series={SERIES} format={String} />}
      </ChartCard>
    </div>
  )
}
