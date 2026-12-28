import { Ban, Bot, ChartColumn, CircleCheck, Hourglass, ListChecks } from 'lucide-react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { Link } from 'react-router'
import { ChartCard, type Series } from '@/components/charts/chart-card'
import { StackedBars } from '@/components/charts/time-charts'
import { ButtonLink } from '@/components/ui/button'
import { FilterBar } from '@/components/ui/controls'
import { IconTile } from '@/components/ui/icon-tile'
import { MetricStrip } from '@/components/ui/metric-strip'
import { PageHeading, Panel, PanelHeader } from '@/components/ui/panel'
import { EmptyState, QueryView } from '@/components/ui/states'
import { CommitChart } from '@/features/repositories/commit-chart'
import { Avatar } from '@/features/repositories/repository-parts'
import { useNow } from '@/hooks/use-now'
import { useCommits, useRepositories, useWorkflows } from '@/hooks/use-workspace'
import type { Repository, Workflow } from '@/types/workspace'
import { countPerDay, RANGES, topAuthors, type Range } from '@/utils/activity'
import { formatDate, plural } from '@/utils/format'
import { TONES } from '@/utils/tones'

const TASKS: Series[] = [{ key: 'count', label: 'Tasks created', color: 'var(--color-series-2)' }]

export function AnalyticsPage() {
  const [range, setRange] = useState<Range>('30')
  const workflows = useWorkflows()
  return (
    <>
      <PageHeading icon={ChartColumn} tone={TONES.green} title="Analytics" note="Tasks in this workspace, and commits from your connected repositories.">
        <FilterBar label="Period" value={range} onChange={setRange} options={[...RANGES]} />
      </PageHeading>
      <QueryView query={useRepositories()}>
        {(repositories) =>
          repositories.length > 0 ? (
            <QueryView query={workflows}>{(list) => <Analytics repositories={repositories} workflows={list} days={Number(range)} />}</QueryView>
          ) : (
            <EmptyState icon={ChartColumn} tone={TONES.green} title="Nothing to measure yet" text="Connect a repository and its activity shows up here.">
              <ButtonLink>
                <Link to="/app/repositories/connect">Connect repository</Link>
              </ButtonLink>
            </EmptyState>
          )
        }
      </QueryView>
    </>
  )
}

function Analytics({ repositories, workflows, days }: { repositories: Repository[]; workflows: Workflow[]; days: number }) {
  const now = useNow(60 * 60_000)
  const rows = countPerDay(
    workflows.map(({ createdAt }) => createdAt),
    days,
    now,
  )
  const start = rows[0]?.day ?? now
  const recent = workflows.filter(({ createdAt }) => createdAt >= start)
  const count = (...statuses: Workflow['status'][]) => recent.filter(({ status }) => statuses.includes(status)).length

  return (
    <div className="space-y-4">
      <MetricStrip
        className="xl:grid-cols-4"
        metrics={[
          { icon: ListChecks, tone: TONES.orange, label: 'Tasks created', value: recent.length, note: `In the last ${days} days` },
          { icon: Hourglass, tone: TONES.gold, label: 'Still active', value: count('queued', 'running', 'awaiting_approval'), note: 'Queued, running or waiting for you' },
          { icon: CircleCheck, tone: TONES.green, label: 'Completed', value: count('completed'), note: 'Ended with a pull request' },
          { icon: Ban, tone: TONES.pink, label: 'Cancelled', value: count('cancelled'), note: 'Stopped by a person' },
        ]}
      />
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <CommitChart repositories={repositories} days={days} now={now} />
        <ChartCard title="Tasks created" note={`${plural(recent.length, 'task')} in the last ${days} days`} series={TASKS} rows={rows} rowLabel={({ day }) => formatDate(day)} value={({ count: value }) => String(value)}>
          <StackedBars rows={rows} series={TASKS} format={String} />
        </ChartCard>
        <Contributors repositories={repositories} since={start} days={days} />
        <Panel className="grid h-full content-center justify-items-center p-8 text-center">
          <IconTile icon={Bot} tone={TONES.violet} size="lg" />
          <h2 className="mt-3 font-semibold">Agent performance</h2>
          <p className="mt-1.5 max-w-sm text-sm text-muted">Success rate, agent time and token use appear after agents finish their first task.</p>
        </Panel>
      </div>
    </div>
  )
}

function Contributors({ repositories, since, days }: { repositories: Repository[]; since: number; days: number }) {
  const { items, isPending } = useCommits(repositories)
  const authors = topAuthors(
    items.flatMap(({ data }) => data).filter(({ at }) => at >= since),
    6,
  )
  const most = authors[0]?.count ?? 1
  return (
    <Panel>
      <PanelHeader title="Most active people" note={`By commits in the last ${days} days, from the latest 100 per repository`} />
      {!isPending && authors.length === 0 && <p className="text-sm text-muted">No commits in this period.</p>}
      <ol className="space-y-3.5">
        {authors.map(({ name, count, avatarUrl }) => (
          <li key={name} className="flex items-center gap-3 text-sm">
            <Avatar url={avatarUrl} className="size-7 rounded-full" />
            <span className="min-w-0 grow">
              <span className="flex justify-between gap-3">
                <span className="truncate font-medium">{name}</span>
                <span className="text-muted tabular-nums">{count}</span>
              </span>
              <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-raised">
                <motion.span className="block h-full rounded-full bg-series-1" initial={{ width: 0 }} animate={{ width: `${(count / most) * 100}%` }} transition={{ duration: 0.6, ease: 'easeOut' }} />
              </span>
            </span>
          </li>
        ))}
      </ol>
    </Panel>
  )
}
