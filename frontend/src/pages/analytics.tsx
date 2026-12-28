import { CircleCheckBig, Clock, Coins, ListChecks } from 'lucide-react'
import { useState } from 'react'
import { ChartCard, type Series } from '@/components/charts/chart-card'
import { Lines, StackedBars } from '@/components/charts/time-charts'
import { FilterBar } from '@/components/ui/controls'
import { PageHeading, Panel, PanelHeader } from '@/components/ui/panel'
import { QueryView } from '@/components/ui/states'
import { Stat } from '@/components/ui/stat'
import { useUsage, useWorkflows } from '@/hooks/use-workspace'
import type { DailyUsage, Workflow } from '@/types/workspace'
import { formatCompact, formatDate, formatDuration } from '@/utils/format'
import { STAGE_ORDER, STAGES } from '@/utils/stages'
import { comparePeriods, groupDays, RANGES, type Range } from '@/utils/usage'

const SUCCESS: Series[] = [{ key: 'successRate', label: 'Success rate', color: 'var(--color-series-1)' }]
const TIME: Series[] = [{ key: 'minutes', label: 'Agent time', color: 'var(--color-series-2)' }]
const TOKENS: Series[] = [
  { key: 'inputTokens', label: 'Input tokens', color: 'var(--color-series-1)' },
  { key: 'outputTokens', label: 'Output tokens', color: 'var(--color-series-2)' },
]
/** Divides each range evenly, so no point covers a shorter period than the others. */
const BUCKET_DAYS: Record<Range, number> = { '7': 1, '30': 5, '90': 10 }
const percent = (value: number) => `${Math.round(value)}%`
const minutes = (value: number) => `${Number(value.toFixed(1))}m`

export function AnalyticsPage() {
  const [range, setRange] = useState<Range>('30')
  const workflows = useWorkflows()
  return (
    <>
      <PageHeading title="Analytics" note="How reliably your agents finish work, how long they take and what they use.">
        <FilterBar label="Period" value={range} onChange={setRange} options={[...RANGES]} />
      </PageHeading>
      <QueryView query={useUsage()}>{(usage) => <Analytics usage={usage} range={range} workflows={workflows.data ?? []} />}</QueryView>
    </>
  )
}

function Analytics({ usage, range, workflows }: { usage: DailyUsage[]; range: Range; workflows: Workflow[] }) {
  const { days, current, previous } = comparePeriods(usage, range)
  const size = BUCKET_DAYS[range]
  const rows = groupDays(days, size)
    .filter(({ completed, failed }) => completed + failed > 0)
    .map((day) => ({ ...day, successRate: (day.completed / (day.completed + day.failed)) * 100 }))
  const per = size === 1 ? 'per day' : `every ${size} days`
  const rate = current.successRate - previous.successRate
  const time = current.minutes - previous.minutes
  const tokens = previous.tokens ? ((current.tokens - previous.tokens) / previous.tokens) * 100 : 0
  const runs = current.completed + current.failed
  const runChange = runs - previous.completed - previous.failed
  const label = (row: { day: number }) => formatDate(row.day)

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat label="Finished workflows" value={String(runs)} icon={ListChecks} tint="violet" change={{ value: runChange, isGoodWhenUp: true, text: `${runChange > 0 ? '+' : ''}${runChange} compared with before` }} />
        <Stat label="Success rate" value={`${current.successRate.toFixed(1)}%`} icon={CircleCheckBig} tint="passed" change={{ value: rate, isGoodWhenUp: true, text: `${rate > 0 ? '+' : ''}${rate.toFixed(1)} points` }} />
        <Stat label="Average agent time" value={`${current.minutes.toFixed(1)} min`} icon={Clock} tint="electric" change={{ value: time, isGoodWhenUp: false, text: `${time > 0 ? '+' : ''}${time.toFixed(1)} min` }} />
        <Stat label="Tokens used" value={formatCompact(current.tokens)} icon={Coins} tint="violet" change={{ value: tokens, isGoodWhenUp: false, text: `${tokens > 0 ? '+' : ''}${tokens.toFixed(0)}% compared with before` }} />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Success rate" note={`Share of workflows that finished, ${per}`} series={SUCCESS} rows={rows} rowLabel={label} value={(row) => percent(row.successRate)}>
          <Lines rows={rows} series={SUCCESS} format={percent} domain={[0, 100]} />
        </ChartCard>
        <ChartCard title="Average agent time" note={`Minutes per workflow, ${per}`} series={TIME} rows={rows} rowLabel={label} value={(row) => minutes(row.minutes)}>
          <Lines rows={rows} series={TIME} format={minutes} />
        </ChartCard>
      </div>
      <ChartCard title="Token usage" note={`Tokens sent to and received from models, ${per}`} series={TOKENS} rows={rows} rowLabel={label} value={(row, key) => formatCompact(row[key as 'inputTokens'])}>
        <StackedBars rows={rows} series={TOKENS} format={formatCompact} />
      </ChartCard>
      <AgentTable workflows={workflows} />
    </div>
  )
}

function AgentTable({ workflows }: { workflows: Workflow[] }) {
  const rows = STAGE_ORDER.filter((key) => key !== 'approval' && key !== 'pull_request').map((key) => {
    const runs = workflows.flatMap(({ stages }) =>
      stages
        .filter((stage) => stage.key === key)
        .flatMap((stage) => [
          ...stage.runs,
          ...(stage.status === 'completed' || stage.status === 'failed' ? [{ status: stage.status, durationMs: stage.elapsedMs, tokens: stage.tokens }] : []),
        ]),
    )
    const average = (pick: (run: (typeof runs)[number]) => number) => (runs.length ? runs.reduce((sum, run) => sum + pick(run), 0) / runs.length : 0)
    return {
      key,
      runs: runs.length,
      success: average(({ status }) => (status === 'completed' ? 100 : 0)),
      duration: average(({ durationMs }) => durationMs),
      tokens: average(({ tokens }) => tokens),
    }
  })
  return (
    <Panel>
      <PanelHeader title="Agent performance" note="From the workflows in your list, including repeated rounds" />
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Agent performance">
        <table className="w-full min-w-[36rem] text-sm">
          <thead className="text-left text-muted">
            <tr>
              <th className="pb-2 font-normal">Agent</th>
              {['Runs', 'Success', 'Average time', 'Average tokens'].map((heading) => (
                <th key={heading} className="pb-2 text-right font-normal">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {rows.map(({ key, runs, success, duration, tokens }) => (
              <tr key={key} className="border-t border-line">
                <th scope="row" className="py-3 text-left font-medium">
                  {STAGES[key].agent}
                </th>
                <td className="py-3 text-right">{runs}</td>
                <td className="py-3 text-right">{percent(success)}</td>
                <td className="py-3 text-right">{formatDuration(duration)}</td>
                <td className="py-3 text-right">{formatCompact(tokens)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}
