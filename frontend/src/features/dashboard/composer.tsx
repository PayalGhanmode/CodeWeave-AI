import { ArrowRight, ArrowUp, Bug, FlaskConical, FolderGit2, GitBranch, LockKeyhole, Search, ShieldCheck, Sparkles } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { IconTile, toneStyle } from '@/components/ui/icon-tile'
import { useAccess, useAction } from '@/hooks/use-workspace'
import { createWorkflow } from '@/services/workspace'
import type { Repository } from '@/types/workspace'
import { TONES } from '@/utils/tones'

const MIN_LENGTH = 20
const IDEAS = ['Add pagination to a slow list and cover it with tests', 'Return a clear error message when a payment fails', 'Rate limit the sign-in endpoint', 'Move settings out of the code and into environment variables']

/** Each one writes the start of a sentence, and the person finishes it. */
const STARTERS = [
  { icon: Bug, tone: TONES.coral, title: 'Fix a bug', note: 'Say what goes wrong', start: 'Fix the bug where ' },
  { icon: Sparkles, tone: TONES.violet, title: 'Add a feature', note: 'Say what people can do', start: 'Add a way for people to ' },
  { icon: FlaskConical, tone: TONES.green, title: 'Write tests', note: 'Name the code to cover', start: 'Write tests for ' },
  { icon: ShieldCheck, tone: TONES.cyan, title: 'Improve security', note: 'Name what to protect', start: 'Improve the security of ' },
]

/** The first sentence, short enough for a title. */
function titleFrom(text: string) {
  const sentence = text.trim().split(/\n|(?<=[.!?])\s/)[0] ?? ''
  if (sentence.length <= 80) return sentence.replace(/[.!]$/, '')
  return `${sentence.slice(0, 80).replace(/\s+\S*$/, '')}…`
}

/** Example requests that follow one another inside the empty field. */
function Ideas() {
  const isStill = useReducedMotion()
  const [index, setIndex] = useState(0)
  useEffect(() => {
    if (isStill) return
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % IDEAS.length), 3500)
    return () => window.clearInterval(timer)
  }, [isStill])
  return (
    <span aria-hidden className="pointer-events-none absolute inset-x-5 top-5 truncate text-lg text-muted">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={index} className="block truncate" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.25 }}>
          {IDEAS[index]}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

function Frame({ children, onSubmit }: { children: ReactNode; onSubmit: () => void }) {
  return (
    <form
      noValidate
      className="woven-border rounded-2xl shadow-2xl shadow-black/40"
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit()
      }}
    >
      {children}
    </form>
  )
}

/** Describe a change and send it to the queue without leaving the dashboard. */
export function TaskComposer({ repositories }: { repositories: Repository[] }) {
  const id = useId()
  const navigate = useNavigate()
  const { canWork } = useAccess()
  const field = useRef<HTMLTextAreaElement>(null)
  const [text, setText] = useState('')
  const [repositoryId, setRepositoryId] = useState(repositories.find(({ allowsExternalModels }) => allowsExternalModels)?.id ?? repositories[0]?.id)
  const repository = repositories.find((item) => item.id === repositoryId) ?? repositories[0]
  const create = useAction(createWorkflow, 'Task added to the queue')
  if (!repository || !canWork) return null

  // A starter on its own is not a request yet.
  const isTooShort = text.trim().length < MIN_LENGTH || STARTERS.some(({ start }) => start.trim() === text.trim())
  const isBlocked = !repository.allowsExternalModels
  const submit = () => {
    if (isTooShort || isBlocked || create.isPending) return
    create.mutate(
      { title: titleFrom(text), description: text.trim(), repositoryId: repository.id, branch: repository.defaultBranch },
      { onSuccess: (workflow) => void navigate(`/app/workflows/${workflow.id}`) },
    )
  }

  return (
    <>
    <Frame onSubmit={submit}>
      <div className="relative">
        {text === '' && <Ideas />}
        <label htmlFor={id} className="sr-only">
          What should change?
        </label>
        <textarea
          ref={field}
          id={id}
          rows={3}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) submit()
          }}
          className="block w-full resize-none bg-transparent p-5 text-lg outline-none"
        />
      </div>
      <div className="flex flex-wrap items-center gap-2 p-3">
        <label className="flex h-9 min-w-0 items-center gap-2 rounded-lg border border-line bg-raised/60 pl-3 text-sm transition-colors focus-within:border-violet hover:border-line-strong/50">
          <FolderGit2 className="size-4 shrink-0 text-thread" aria-hidden />
          <span className="sr-only">Repository</span>
          <select value={repository.id} onChange={(event) => setRepositoryId(event.target.value)} className="h-full max-w-56 min-w-0 truncate max-sm:max-w-24 rounded-lg bg-raised/0 pr-2 outline-none">
            {repositories.map(({ id: value, name }) => (
              <option key={value} value={value} className="bg-raised">
                {name}
              </option>
            ))}
          </select>
        </label>
        <span className="flex h-9 items-center gap-2 px-2 text-sm text-muted max-sm:hidden">
          <GitBranch className="size-4" aria-hidden />
          {repository.defaultBranch}
        </span>
        <p className="ml-auto text-sm text-muted max-sm:hidden" aria-live="polite">
          {isBlocked ? (
            <Link to={`/app/repositories/${repository.id}`} className="flex items-center gap-1.5 text-waiting underline-offset-4 hover:underline">
              <LockKeyhole className="size-4" aria-hidden />
              Closed to AI models
            </Link>
          ) : text === '' ? null : isTooShort ? (
            'Add a little more detail'
          ) : (
            'Ctrl Enter to send'
          )}
        </p>
        <Button type="submit" className="max-sm:ml-auto" disabled={isTooShort || isBlocked} isLoading={create.isPending}>
          Create task
          <ArrowUp aria-hidden />
        </Button>
      </div>
    </Frame>
    <ul aria-label="Ways to start" className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {STARTERS.map(({ icon, tone, title, note, start }, index) => (
        <motion.li key={title} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + index * 0.06 }}>
          <button
            type="button"
            style={toneStyle(tone)}
            onClick={() => {
              setText(start)
              field.current?.focus()
            }}
            className="tint group flex size-full items-center gap-3 rounded-xl p-3 text-left transition duration-200 hover:-translate-y-0.5"
          >
            <IconTile icon={icon} tone={tone} className="transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6" />
            <span className="min-w-0">
              <span className="block text-sm font-semibold">{title}</span>
              <span className="block truncate text-xs text-muted max-sm:hidden">{note}</span>
            </span>
          </button>
        </motion.li>
      ))}
    </ul>
    </>
  )
}

/** The same place, before there is any code to work on. */
export function ConnectPrompt() {
  const navigate = useNavigate()
  const [text, setText] = useState('')
  return (
    <Frame onSubmit={() => void navigate(`/app/repositories/connect${text.trim() ? `?q=${encodeURIComponent(text.trim())}` : ''}`)}>
      <div className="flex flex-wrap items-center gap-3 p-3 pl-5">
        <Search className="size-5 shrink-0 text-thread" aria-hidden />
        <input
          type="search"
          aria-label="Find a GitHub repository"
          placeholder="Paste a GitHub link, or type a username"
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="h-12 min-w-0 grow basis-56 bg-transparent text-lg outline-none placeholder:text-muted"
        />
        <Button type="submit" size="lg">
          Find repository
          <ArrowRight aria-hidden />
        </Button>
      </div>
    </Frame>
  )
}
