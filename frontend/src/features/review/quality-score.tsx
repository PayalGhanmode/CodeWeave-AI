import type { WorkflowResults } from '@/types/workspace'
import { countBySeverity } from '@/utils/workflow'

const RADIUS = 52
const LENGTH = 2 * Math.PI * RADIUS

export function QualityScore({ results }: { results: WorkflowResults }) {
  const { score, tests, findings } = results
  const color = score >= 85 ? 'stroke-passed' : score >= 70 ? 'stroke-waiting' : 'stroke-failed'
  const severity = countBySeverity(findings)
  const passed = tests.filter(({ status }) => status === 'passed').length
  return (
    <div className="@container flex flex-wrap items-center gap-x-10 gap-y-6">
      <svg viewBox="0 0 128 128" className="size-36 shrink-0" role="img" aria-label={`Quality score ${score} out of 100`}>
        <circle cx="64" cy="64" r={RADIUS} fill="none" strokeWidth="9" className="stroke-raised" />
        <circle cx="64" cy="64" r={RADIUS} fill="none" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(score / 100) * LENGTH} ${LENGTH}`} transform="rotate(-90 64 64)" className={color} />
        <text x="64" y="66" textAnchor="middle" className="fill-ink text-[32px] font-semibold">
          {score}
        </text>
        <text x="64" y="84" textAnchor="middle" className="fill-muted text-[11px]">
          Quality score
        </text>
      </svg>
      <dl className="grid grow grid-cols-2 gap-x-8 gap-y-4 @2xl:grid-cols-4">
        {[
          ['Critical', severity.critical],
          ['Major', severity.major],
          ['Minor', severity.minor],
          ['Tests passed', `${passed} of ${tests.length}`],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-0.5 text-xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
