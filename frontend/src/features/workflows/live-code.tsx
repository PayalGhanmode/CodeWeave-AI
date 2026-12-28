import type { FileChange } from '@/types/workspace'
import { countChanges } from '@/utils/diff'

const VISIBLE = 11

/** Shows the change growing line by line while the Developer agent works. */
export function LiveCode({ changes, progress }: { changes: FileChange[]; progress: number }) {
  const position = Math.min(progress, 0.999) * changes.length
  const file = changes[Math.floor(position)]
  if (!file) return null
  const lines = file.after.trimEnd().split('\n')
  // Files open part-written, so there is always some code to read.
  const written = Math.ceil((0.35 + 0.65 * (position % 1)) * lines.length)
  const first = Math.max(0, written - VISIBLE)
  const existing = new Set(file.before.split('\n'))
  const { additions } = countChanges(file.before, file.after)

  return (
    <figure className="overflow-hidden rounded-lg border border-line bg-panel">
      <figcaption className="flex items-center justify-between gap-3 border-b border-line px-3 py-2 font-mono text-xs">
        <span className="truncate">{file.path}</span>
        <span className="shrink-0 text-passed">+{additions}</span>
      </figcaption>
      <pre aria-hidden className="h-60 overflow-hidden py-2 font-mono text-xs leading-5">
        {lines.slice(first, written).map((line, index) => {
          const number = first + index + 1
          const isNew = line.trim() !== '' && !existing.has(line)
          return (
            <div key={number} className={isNew ? 'flex bg-passed/8' : 'flex text-muted'}>
              <span className="w-10 shrink-0 pr-3 text-right text-line-strong select-none">{number}</span>
              <span className="overflow-hidden text-ellipsis whitespace-pre">{line}</span>
              {number === written && progress < 1 && <span className="ml-px w-1.5 animate-caret bg-thread" />}
            </div>
          )
        })}
      </pre>
    </figure>
  )
}
