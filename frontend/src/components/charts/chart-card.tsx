import { ChartColumn, Table2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Panel, PanelHeader } from '@/components/ui/panel'

export interface Series {
  key: string
  label: string
  color: string
}

interface ChartCardProps<Row> {
  title: string
  note: string
  series: Series[]
  rows: Row[]
  rowLabel: (row: Row) => string
  value: (row: Row, key: string) => string
  children: ReactNode
  className?: string
}

/** A chart with a legend and the same data as a table. */
export function ChartCard<Row>({ title, note, series, rows, rowLabel, value, children, className }: ChartCardProps<Row>) {
  const [isTable, setIsTable] = useState(false)
  const Icon = isTable ? ChartColumn : Table2
  return (
    <Panel className={className}>
      <PanelHeader title={title} note={note}>
        <Button variant="ghost" size="icon" className="-my-1.5 -mr-1.5" aria-label={isTable ? `Show ${title} as a chart` : `Show ${title} as a table`} title={isTable ? 'Show chart' : 'Show table'} onClick={() => setIsTable(!isTable)}>
          <Icon aria-hidden />
        </Button>
      </PanelHeader>
      {isTable ? (
        <div className="h-64 overflow-auto" tabIndex={0} role="region" aria-label={`${title}, table`}>
          <table className="w-full text-sm tabular-nums">
            <thead className="sticky top-0 bg-surface text-left text-muted">
              <tr>
                <th className="py-2 font-normal">Date</th>
                {series.map(({ key, label }) => (
                  <th key={key} className="py-2 text-right font-normal">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.toReversed().map((row) => (
                <tr key={rowLabel(row)} className="border-t border-line">
                  <td className="py-2">{rowLabel(row)}</td>
                  {series.map(({ key }) => (
                    <td key={key} className="py-2 text-right">
                      {value(row, key)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <div className="h-56">{children}</div>
          {series.length > 1 && (
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
              {series.map(({ key, label, color }) => (
                <li key={key} className="flex items-center gap-2">
                  <span className="size-2.5 rounded-sm" style={{ background: color }} />
                  {label}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Panel>
  )
}
