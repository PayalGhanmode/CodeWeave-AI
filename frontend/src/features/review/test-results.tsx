import { CircleCheck, CircleX, FlaskConical } from 'lucide-react'
import { EmptyState } from '@/components/ui/states'
import type { WorkflowResults } from '@/types/workspace'

export function TestSummary({ results }: { results: WorkflowResults }) {
  const passed = results.tests.filter(({ status }) => status === 'passed').length
  const failed = results.tests.length - passed
  const duration = results.tests.reduce((sum, test) => sum + test.durationMs, 0)
  if (results.testProblem) return <EmptyState icon={FlaskConical} title="No test results" text={`${results.testProblem}. Check this change with extra care.`} />
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4">
      {[
        ['Passed', passed],
        ['Failed', failed],
        ['Coverage', `${results.coverage}%`],
        ['Test time', `${(duration / 1000).toFixed(1)}s`],
      ].map(([label, value]) => (
        <div key={label} className="bg-surface px-5 py-4">
          <dt className="text-sm text-muted">{label}</dt>
          <dd className="mt-1 text-2xl font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function TestList({ results }: { results: WorkflowResults }) {
  const files = Map.groupBy(results.tests, ({ file }) => file)
  return (
    <div className="space-y-4">
      {[...files].map(([file, tests]) => (
        <section key={file} className="rounded-xl border border-line bg-surface">
          <h2 className="border-b border-line px-4 py-3 font-mono text-sm [overflow-wrap:anywhere]">{file}</h2>
          <ul className="divide-y divide-line">
            {tests.map(({ name, status, durationMs, message }) => (
              <li key={name} className="px-4 py-3">
                <div className="flex items-center gap-3 text-sm">
                  {status === 'passed' ? <CircleCheck className="size-4 shrink-0 text-passed" aria-label="Passed" /> : <CircleX className="size-4 shrink-0 text-failed" aria-label="Failed" />}
                  <span className="min-w-0 grow font-mono text-xs [overflow-wrap:anywhere]">{name}</span>
                  <span className="shrink-0 text-xs text-muted tabular-nums">{durationMs} ms</span>
                </div>
                {message && <p className="mt-2 rounded-lg bg-failed/8 p-3 font-mono text-xs text-failed [overflow-wrap:anywhere]">{message}</p>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
