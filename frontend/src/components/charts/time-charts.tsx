import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Series } from '@/components/charts/chart-card'
import { formatDate } from '@/utils/format'

type Row = { day: number } & Record<string, number>
interface TimeChartProps {
  rows: Row[]
  series: Series[]
  format: (value: number) => string
}

interface TipProps extends Pick<TimeChartProps, 'series' | 'format'> {
  active?: boolean
  payload?: readonly { payload?: unknown }[]
}

function Tip({ active, payload, series, format }: TipProps) {
  const row = payload?.[0]?.payload as Row | undefined
  if (!active || !row) return null
  return (
    <div className="rounded-lg border border-line bg-raised px-3 py-2 text-sm shadow-xl shadow-black/40">
      <p className="mb-1 text-muted">{formatDate(row.day)}</p>
      {series.map(({ key, label, color }) => (
        <p key={key} className="flex items-center gap-2">
          <span className="size-2.5 rounded-sm" style={{ background: color }} />
          <span className="grow pr-4">{label}</span>
          <span className="font-medium tabular-nums">{format(row[key] ?? 0)}</span>
        </p>
      ))}
    </div>
  )
}

const axis = { stroke: '#a5abc9', fontSize: 12, tickLine: false, axisLine: false }
const xAxis = <XAxis dataKey="day" tickFormatter={formatDate} minTickGap={48} {...axis} />
const grid = <CartesianGrid vertical={false} stroke="#242a4c" />
const margin = { top: 8, right: 8, bottom: 0, left: 0 }

export function StackedBars({ rows, series, format }: TimeChartProps) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={rows} margin={margin} barCategoryGap="20%">
        {grid}
        {xAxis}
        <YAxis width={44} allowDecimals={false} tickFormatter={format} {...axis} />
        <Tooltip cursor={{ fill: '#8b5cf622' }} content={(props) => <Tip {...props} series={series} format={format} />} />
        {series.map(({ key, color }) => (
          <Bar key={key} dataKey={key} stackId="all" fill={color} stroke="#0f1226" strokeWidth={1} maxBarSize={24} radius={[3, 3, 0, 0]} isAnimationActive={false} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}

export function Lines({ rows, series, format, domain }: TimeChartProps & { domain?: [number, number] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={rows} margin={margin}>
        {grid}
        {xAxis}
        <YAxis width={44} domain={domain} tickFormatter={format} {...axis} />
        <Tooltip cursor={{ stroke: '#6a7199' }} content={(props) => <Tip {...props} series={series} format={format} />} />
        {series.map(({ key, color }) => (
          <Area key={key} dataKey={key} type="monotone" stroke={color} strokeWidth={2} fill={color} fillOpacity={0.12} activeDot={{ r: 5, stroke: '#0f1226', strokeWidth: 2 }} isAnimationActive={false} />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  )
}
