import { BookOpenText, ExternalLink, LoaderCircle, Search, SearchX } from 'lucide-react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { EmptyState, QueryView } from '@/components/ui/states'
import { useNow } from '@/hooks/use-now'
import { isReading, useAccess, useAction, useCodeSearch } from '@/hooks/use-workspace'
import { readCode } from '@/services/workspace'
import type { CodeMatch, Repository } from '@/types/workspace'
import { formatAgo, plural } from '@/utils/format'
import { TONES } from '@/utils/tones'

const PREVIEW_LINES = 14

export function CodeSearch({ repository }: { repository: Repository }) {
  const { status, error, readAt } = repository.index
  if (readAt === null) {
    if (isReading(repository)) return <Reading />
    return (
      <EmptyState
        icon={BookOpenText}
        tone={TONES.cyan}
        title={status === 'failed' ? 'The code could not be read' : 'Read the code first'}
        text={status === 'failed' ? error : 'CodeWeave reads the files once, then you can search them. This usually takes a few seconds, and nothing is sent to an AI model.'}
      >
        <ReadButton repository={repository} label={status === 'failed' ? 'Try again' : 'Read the code'} />
      </EmptyState>
    )
  }
  return <SearchView repository={repository} readAt={readAt} />
}

function Reading() {
  return (
    <div role="status" className="grid justify-items-center gap-3 rounded-xl border border-line bg-surface px-6 py-14 text-center">
      <LoaderCircle className="size-8 animate-spin text-thread" aria-hidden />
      <p className="font-semibold">Reading the code</p>
      <p className="text-sm text-muted">This usually takes a few seconds. You can leave this page.</p>
    </div>
  )
}

function ReadButton({ repository, label }: { repository: Repository; label: string }) {
  const { canWork } = useAccess()
  const read = useAction(readCode)
  if (!canWork) return <p className="text-sm text-muted">Ask a member of your team to start this.</p>
  return (
    <Button isLoading={read.isPending} onClick={() => read.mutate(repository.id)}>
      {label}
    </Button>
  )
}

function SearchView({ repository, readAt }: { repository: Repository; readAt: number }) {
  const now = useNow()
  const [text, setText] = useState('')
  const [submitted, setSubmitted] = useState('')
  const { status, error, files, isPartial, sha } = repository.index
  return (
    <>
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault()
          setSubmitted(text.trim())
        }}
        className="woven-border flex items-center gap-3 rounded-2xl py-2 pr-2 pl-5"
      >
        <Search className="size-5 shrink-0 text-thread" aria-hidden />
        <input
          type="search"
          aria-label="Search the code"
          placeholder="A function name, or a question"
          maxLength={300}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="h-10 min-w-0 grow bg-transparent outline-none placeholder:text-muted sm:text-lg"
        />
        <Button type="submit" disabled={!text.trim()}>
          Search
        </Button>
      </form>
      <p className="mt-3 mb-5 text-sm text-muted">
        {isReading(repository) ? 'Reading the newest code. ' : ''}
        {isPartial ? 'Only the first ' : ''}
        {plural(files, 'file')} read {formatAgo(readAt, now)}
        {sha && (
          <>
            {' '}
            at <span className="font-mono text-xs">{sha.slice(0, 7)}</span>
          </>
        )}
        . Press Sync to read new changes.
      </p>
      {status === 'failed' && (
        <div className="mb-5">
          <Alert>The newest code could not be read, so this searches the previous version. {error}</Alert>
        </div>
      )}
      {submitted ? (
        <Results key={submitted} repository={repository} text={submitted} />
      ) : (
        <p className="text-muted">Results show the exact file and lines. The search runs on your own server.</p>
      )}
    </>
  )
}

function Results({ repository, text }: { repository: Repository; text: string }) {
  return (
    <QueryView query={useCodeSearch(repository, text)}>
      {({ matches, terms, sha }) =>
        matches.length === 0 ? (
          <EmptyState icon={SearchX} title="Nothing found" text="Try fewer words, or a word that is likely to be in the code." />
        ) : (
          <ol aria-label="Search results" className="space-y-4">
            {matches.map((match, index) => (
              <motion.li key={match.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index, 8) * 0.04 }}>
                <Match match={match} terms={terms} url={`${repository.url}/blob/${sha}/${match.path.split('/').map(encodeURIComponent).join('/')}`} />
              </motion.li>
            ))}
          </ol>
        )
      }
    </QueryView>
  )
}

function Match({ match, terms, url }: { match: CodeMatch; terms: string[]; url: string }) {
  const [isOpen, setIsOpen] = useState(false)
  const lines = match.content.split('\n')
  const lastLine = match.startLine + lines.length - 1
  const visible = isOpen ? lines : lines.slice(0, PREVIEW_LINES)
  return (
    <article className="overflow-hidden rounded-xl border border-line bg-surface">
      <header className="flex items-center gap-4 border-b border-line px-4 py-3">
        <div className="min-w-0 grow">
          <h3 className="font-mono text-sm [overflow-wrap:anywhere]">
            {match.path}
            <span className="text-muted">
              :{match.startLine}-{lastLine}
            </span>
          </h3>
          {match.symbol && <p className="mt-0.5 truncate text-sm text-thread">{match.symbol}</p>}
        </div>
        <a href={`${url}#L${match.startLine}-L${lastLine}`} target="_blank" rel="noreferrer" aria-label={`Open ${match.path} on GitHub`} className="flex shrink-0 items-center gap-1.5 text-sm text-muted hover:text-ink">
          <ExternalLink className="size-4" aria-hidden />
          <span className="max-sm:hidden">GitHub</span>
        </a>
      </header>
      <div className="overflow-x-auto py-3 font-mono text-xs leading-5" tabIndex={0} role="region" aria-label={`Code in ${match.path}`}>
        {visible.map((line, index) => (
          <div key={index} className="flex w-max min-w-full pr-4 whitespace-pre">
            <span aria-hidden className="w-14 shrink-0 pr-4 text-right text-muted select-none">
              {match.startLine + index}
            </span>
            <code>
              <Highlighted text={line} terms={terms} />
            </code>
          </div>
        ))}
      </div>
      {lines.length > PREVIEW_LINES && (
        <button type="button" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)} className="w-full border-t border-line px-4 py-2.5 text-left text-sm text-muted transition-colors hover:bg-raised/60 hover:text-ink">
          {isOpen ? 'Show less' : `Show all ${lines.length} lines`}
        </button>
      )}
    </article>
  )
}

/** Terms hold only letters, digits and underscores, so they are safe inside a pattern. */
function Highlighted({ text, terms }: { text: string; terms: string[] }) {
  if (terms.length === 0) return text
  const longestFirst = [...terms].sort((a, b) => b.length - a.length)
  return text.split(new RegExp(`(${longestFirst.join('|')})`, 'gi')).map((part, index) =>
    index % 2 === 1 ? (
      <mark key={index} className="rounded-sm bg-violet/35 text-ink">
        {part}
      </mark>
    ) : (
      part
    ),
  )
}
