import { ShieldCheck } from 'lucide-react'
import { SeverityBadge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/states'
import type { Finding, Severity } from '@/types/workspace'

const ORDER: Severity[] = ['critical', 'major', 'minor']

export function FindingsList({ findings, onOpenFile }: { findings: Finding[]; onOpenFile?: (path: string) => void }) {
  if (findings.length === 0) return <EmptyState icon={ShieldCheck} title="No findings" text="The agents did not find anything to report here." />
  const sorted = findings.toSorted((a, b) => ORDER.indexOf(a.severity) - ORDER.indexOf(b.severity))
  return (
    <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
      {sorted.map(({ id, source, severity, title, detail, suggestion, path, line }) => (
        <li key={id} className="p-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <SeverityBadge severity={severity} />
            <h3 className="font-medium">{title}</h3>
            <span className="text-sm text-muted">{source === 'security' ? 'Security agent' : 'Code Reviewer agent'}</span>
          </div>
          <p className="mt-2 max-w-prose text-muted">{detail}</p>
          <p className="mt-2 max-w-prose">
            <span className="font-medium">Suggested fix: </span>
            {suggestion}
          </p>
          {onOpenFile ? (
            <button type="button" onClick={() => onOpenFile(path)} className="mt-3 font-mono text-xs text-thread underline-offset-4 hover:underline">
              {path}:{line}
            </button>
          ) : (
            <p className="mt-3 font-mono text-xs text-muted">
              {path}:{line}
            </p>
          )}
        </li>
      ))}
    </ul>
  )
}
