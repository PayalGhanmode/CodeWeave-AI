import { Columns2, FileCode2, FilePlus2, Rows2 } from 'lucide-react'
import { useState } from 'react'
import { LazyDiffViewer } from '@/components/code/lazy'
import { FilterBar } from '@/components/ui/controls'
import type { FileChange } from '@/types/workspace'
import { cn } from '@/utils/cn'
import { countChanges } from '@/utils/diff'

export function LineCounts({ additions, deletions }: { additions: number; deletions: number }) {
  return (
    <span className="shrink-0 font-mono text-xs">
      <span className="text-passed">
        +{additions}
        <span className="sr-only"> lines added</span>
      </span>{' '}
      <span className="text-failed">
        -{deletions}
        <span className="sr-only"> lines removed</span>
      </span>
    </span>
  )
}

interface ChangeBrowserProps {
  changes: FileChange[]
  selected: string | undefined
  onSelect: (path: string) => void
}

export function ChangeBrowser({ changes, selected, onSelect }: ChangeBrowserProps) {
  const [view, setView] = useState<'split' | 'inline'>('split')
  const file = changes.find(({ path }) => path === selected) ?? changes[0]
  if (!file) return null

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <ul aria-label="Changed files" className="border-line p-2 max-lg:border-b lg:border-r">
        {changes.map((change) => {
          const Icon = change.before ? FileCode2 : FilePlus2
          const isActive = change === file
          return (
            <li key={change.path}>
              <button
                type="button"
                aria-pressed={isActive}
                onClick={() => onSelect(change.path)}
                className={cn('flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors', isActive ? 'bg-raised' : 'text-muted hover:bg-raised/60 hover:text-ink')}
              >
                <Icon className="size-4 shrink-0 text-thread" aria-hidden />
                <span className="min-w-0 grow font-mono text-xs [overflow-wrap:anywhere]">{change.path}</span>
                <LineCounts {...countChanges(change.before, change.after)} />
              </button>
            </li>
          )
        })}
      </ul>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div className="min-w-0 basis-64 grow">
            <h2 className="font-mono text-sm [overflow-wrap:anywhere]">{file.path}</h2>
            <p className="mt-0.5 text-sm text-muted">{file.summary}</p>
          </div>
          <div className="max-md:hidden">
            <FilterBar
              label="Diff layout"
              value={view}
              onChange={setView}
              options={[
                { value: 'split', label: <span className="flex items-center gap-1.5"><Columns2 className="size-4" aria-hidden />Side by side</span> },
                { value: 'inline', label: <span className="flex items-center gap-1.5"><Rows2 className="size-4" aria-hidden />Inline</span> },
              ]}
            />
          </div>
        </div>
        <div className="h-[30rem]">
          <LazyDiffViewer {...file} isSideBySide={view === 'split'} />
        </div>
      </div>
    </div>
  )
}
