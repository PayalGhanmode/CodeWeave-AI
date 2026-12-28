import { ArrowLeft, Check, ExternalLink, FolderGit2, Plus, RefreshCw, Search, SearchX } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { Alert } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button, ButtonLink } from '@/components/ui/button'
import { FilterBar, Switch } from '@/components/ui/controls'
import { Dialog } from '@/components/ui/dialog'
import { inputStyles } from '@/components/ui/field'
import { PageHeading, Panel, PanelHeader } from '@/components/ui/panel'
import { EmptyState, QueryView, Skeleton } from '@/components/ui/states'
import { CodeSearch } from '@/features/repositories/code-search'
import { CommitChart } from '@/features/repositories/commit-chart'
import { Avatar, CommitList, FileExplorer, RepositoryFacts } from '@/features/repositories/repository-parts'
import { WorkflowRow } from '@/features/workflows/workflow-row'
import { useNow } from '@/hooks/use-now'
import { useAccess, useAction, useBranches, useCommits, useGitHubSearch, useRepositories, useSyncRepository, useWorkflows } from '@/hooks/use-workspace'
import { connectRepository, disconnectRepository, setExternalModels } from '@/services/workspace'
import type { GitHubRepository, Repository } from '@/types/workspace'
import { cn } from '@/utils/cn'
import { formatAgo, plural } from '@/utils/format'
import { trackPointer } from '@/utils/track-pointer'
import { TONES } from '@/utils/tones'

const BackLink = () => (
  <Link to="/app/repositories" className="mb-4 inline-flex items-center gap-2 text-sm text-muted hover:text-ink">
    <ArrowLeft className="size-4" aria-hidden />
    All repositories
  </Link>
)

function ConnectLink() {
  const { canManage } = useAccess()
  if (!canManage) return null
  return (
    <ButtonLink>
      <Link to="/app/repositories/connect">
        <Plus aria-hidden />
        Connect repository
      </Link>
    </ButtonLink>
  )
}

export function RepositoriesPage() {
  const [search, setSearch] = useState('')
  return (
    <>
      <PageHeading icon={FolderGit2} tone={TONES.cyan} title="Repositories" note="Code your agents can read and propose changes to.">
        <ConnectLink />
      </PageHeading>
      <QueryView query={useRepositories()}>
        {(repositories) => {
          if (repositories.length === 0) {
            return (
              <EmptyState icon={FolderGit2} tone={TONES.cyan} title="No repositories yet" text="Connect any public GitHub repository to browse its code and create tasks for it.">
                <ConnectLink />
              </EmptyState>
            )
          }
          const term = search.trim().toLowerCase()
          const visible = repositories.filter(({ name, description }) => `${name} ${description}`.toLowerCase().includes(term))
          return (
            <>
              <input type="search" aria-label="Search repositories" placeholder="Search repositories" value={search} onChange={(event) => setSearch(event.target.value)} className={cn(inputStyles, 'mb-4 max-w-xs')} />
              {visible.length === 0 && <EmptyState icon={SearchX} title="No repositories match" text="Try a shorter search." />}
              <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
                {visible.map((repository, index) => (
                  <motion.li key={repository.id} layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index, 8) * 0.04 }}>
                    <RepositoryCard repository={repository} />
                  </motion.li>
                ))}
              </ul>
            </>
          )
        }}
      </QueryView>
    </>
  )
}

function RepositoryCard({ repository }: { repository: Repository }) {
  const { id, name, description, avatarUrl, allowsExternalModels } = repository
  const [owner, title] = name.split('/')
  return (
    <Link to={`/app/repositories/${id}`} onPointerMove={trackPointer} className="spotlight flex h-full flex-col rounded-xl border border-line bg-surface p-5 transition-colors lit hover:border-line-strong/50">
      <span className="flex items-center gap-3">
        <Avatar url={avatarUrl} className="size-10 rounded-lg" />
        <span className="min-w-0 grow">
          <span className="block truncate font-semibold">{title}</span>
          <span className="block truncate text-sm text-muted">{owner}</span>
        </span>
        <Badge tone={allowsExternalModels ? 'passed' : 'waiting'}>{allowsExternalModels ? 'AI allowed' : 'AI blocked'}</Badge>
      </span>
      <span className="mt-4 mb-5 line-clamp-2 text-sm text-muted">{description || 'No description on GitHub.'}</span>
      <span className="mt-auto">
        <RepositoryFacts repository={repository} />
      </span>
    </Link>
  )
}

export function RepositoryDetailPage() {
  const { repositoryId } = useParams()
  return (
    <>
      <BackLink />
      <QueryView query={useRepositories()}>
        {(repositories) => {
          const repository = repositories.find(({ id }) => id === repositoryId)
          return repository ? <RepositoryDetail repository={repository} /> : <EmptyState icon={FolderGit2} tone={TONES.cyan} title="Repository not found" text="It may have been disconnected, or it belongs to another organization." />
        }}
      </QueryView>
    </>
  )
}

function RepositoryDetail({ repository }: { repository: Repository }) {
  const now = useNow()
  const { canWork } = useAccess()
  const [tab, setTab] = useState<'overview' | 'search' | 'files' | 'commits' | 'tasks'>('overview')
  const sync = useSyncRepository(repository.id)
  const { data: workflows = [] } = useWorkflows()
  const own = workflows.filter(({ repositoryId }) => repositoryId === repository.id)
  const isEmpty = useBranches(repository.id).data?.length === 0

  return (
    <>
      <header className="mb-6 flex flex-wrap items-start gap-x-5 gap-y-4">
        <Avatar url={repository.avatarUrl} className="size-14 rounded-xl" />
        <div className="min-w-0 grow basis-72">
          <h1 className="text-2xl font-semibold tracking-tight [overflow-wrap:anywhere]">{repository.name}</h1>
          <p className="mt-1 mb-2.5 max-w-prose text-sm text-muted">{repository.description || 'No description on GitHub.'}</p>
          <RepositoryFacts repository={repository} />
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink variant="outline">
            <a href={repository.url} target="_blank" rel="noreferrer">
              <ExternalLink aria-hidden />
              GitHub
            </a>
          </ButtonLink>
          {canWork && (
            <>
              <Button variant="outline" disabled={sync.isPending} onClick={sync.run} title={`Last synced ${formatAgo(repository.syncedAt, now)}`}>
                <RefreshCw className={cn(sync.isPending && 'animate-spin')} aria-hidden />
                Sync
              </Button>
              <ButtonLink>
                <Link to={`/app/tasks/new?repository=${repository.id}`}>New task</Link>
              </ButtonLink>
            </>
          )}
        </div>
      </header>
      <div className="mb-4">
        <FilterBar
          label="Repository view"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'overview', label: 'Overview' },
            { value: 'search', label: 'Search code' },
            { value: 'files', label: 'Files' },
            { value: 'commits', label: 'Commits' },
            { value: 'tasks', label: `Tasks (${own.length})` },
          ]}
        />
      </div>
      {isEmpty && tab !== 'tasks' && <EmptyRepository repository={repository} />}
      {tab === 'overview' && <Overview repository={repository} isEmpty={isEmpty} />}
      {tab === 'search' && !isEmpty && <CodeSearch repository={repository} />}
      {tab === 'files' && !isEmpty && <FileExplorer repository={repository} />}
      {tab === 'commits' && !isEmpty && <Commits repository={repository} />}
      {tab === 'tasks' &&
        (own.length > 0 ? (
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {own.map((workflow) => (
              <WorkflowRow key={workflow.id} workflow={workflow} />
            ))}
          </ul>
        ) : (
          <EmptyState icon={FolderGit2} tone={TONES.cyan} title="No tasks yet" text="Tasks for this repository appear here." />
        ))}
    </>
  )
}

function EmptyRepository({ repository }: { repository: Repository }) {
  return (
    <div className="mb-4">
      <EmptyState icon={FolderGit2} tone={TONES.cyan} title="This repository is empty" text="Add a first file on GitHub, or push some code. Then press Sync and it appears here.">
        <ButtonLink>
          <a href={`${repository.url}/new/${encodeURIComponent(repository.defaultBranch)}`} target="_blank" rel="noreferrer">
            <Plus aria-hidden />
            Add a file on GitHub
          </a>
        </ButtonLink>
      </EmptyState>
    </div>
  )
}

function Overview({ repository, isEmpty }: { repository: Repository; isEmpty: boolean }) {
  const now = useNow(60 * 60_000)
  const { canManage } = useAccess()
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-4">
        {!isEmpty && <CommitChart repositories={[repository]} days={30} now={now} />}
        <DataAccess repository={repository} />
        {canManage && <Disconnect repository={repository} />}
      </div>
      {!isEmpty && <Branches repository={repository} />}
    </div>
  )
}

function Branches({ repository }: { repository: Repository }) {
  return (
    <Panel>
      <PanelHeader title="Branches" />
      <QueryView query={useBranches(repository.id)}>
        {(branches) => (
          <ul className="max-h-96 space-y-2.5 overflow-y-auto font-mono text-xs">
            {[...new Set([repository.defaultBranch, ...branches])].map((branch) => (
              <li key={branch} className="flex items-center justify-between gap-3">
                <span className="truncate">{branch}</span>
                {branch === repository.defaultBranch && <Badge>Default</Badge>}
              </li>
            ))}
          </ul>
        )}
      </QueryView>
    </Panel>
  )
}

function Commits({ repository }: { repository: Repository }) {
  const { items, isPending, error } = useCommits([repository])
  if (isPending) return <Skeleton rows={6} />
  if (error) return <Alert>{error}</Alert>
  return <CommitList commits={items.flatMap(({ data }) => data).slice(0, 50)} />
}

const MODEL_NOTE = 'Code is sent to your model provider when agents work on it. On the free Gemini tier, Google may use it to improve its products and people may review it.'

function DataAccess({ repository }: { repository: Repository }) {
  const { canManage } = useAccess()
  const update = useAction(setExternalModels, 'Data access updated')
  return (
    <Panel>
      <div className="flex items-start justify-between gap-6">
        <div>
          <h2 className="font-semibold">Allow AI models to read this code</h2>
          <p className="mt-1.5 max-w-prose text-sm text-muted">{MODEL_NOTE} Tasks can only be created while this is on.</p>
        </div>
        <Switch
          label="Allow AI models to read this code"
          checked={repository.allowsExternalModels}
          disabled={!canManage || update.isPending}
          onCheckedChange={(isAllowed) => update.mutate({ id: repository.id, isAllowed })}
        />
      </div>
    </Panel>
  )
}

function Disconnect({ repository }: { repository: Repository }) {
  const navigate = useNavigate()
  const [isOpen, setIsOpen] = useState(false)
  const { data: workflows = [] } = useWorkflows()
  const tasks = workflows.filter(({ repositoryId }) => repositoryId === repository.id).length
  const disconnect = useAction(disconnectRepository, `${repository.name} disconnected`)
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 px-1 py-2">
      <p className="text-sm text-muted">Disconnecting removes this repository from CodeWeave. Nothing changes on GitHub.</p>
      <Button variant="danger" onClick={() => setIsOpen(true)}>
        Disconnect
      </Button>
      <Dialog
        open={isOpen}
        onOpenChange={setIsOpen}
        title={`Disconnect ${repository.name}?`}
        description={tasks > 0 ? `This also deletes ${plural(tasks, 'task')} for this repository. It cannot be undone.` : 'You can connect it again at any time.'}
      >
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setIsOpen(false)}>
            Keep it
          </Button>
          <Button variant="danger" isLoading={disconnect.isPending} onClick={() => disconnect.mutate(repository.id, { onSuccess: () => void navigate('/app/repositories') })}>
            Disconnect repository
          </Button>
        </div>
      </Dialog>
    </div>
  )
}

export function ConnectRepositoryPage() {
  const [params, setParams] = useSearchParams()
  const { canManage } = useAccess()
  const [text, setText] = useState(params.get('q') ?? '')
  const [selected, setSelected] = useState<GitHubRepository | null>(null)
  const term = params.get('q')?.trim() ?? ''
  const { data: connected = [] } = useRepositories()

  // Waits for a pause in typing, because GitHub limits how often it can be searched.
  useEffect(() => {
    const timer = window.setTimeout(() => setParams(text.trim() ? { q: text.trim() } : {}, { replace: true }), 600)
    return () => window.clearTimeout(timer)
  }, [text, setParams])

  return (
    <>
      <BackLink />
      <PageHeading icon={FolderGit2} tone={TONES.cyan} title="Connect a repository" note="Any public repository on GitHub. CodeWeave only reads it." />
      {canManage ? (
        <>
          <div className="woven-border mb-6 flex items-center gap-3 rounded-2xl px-5">
            <Search className="size-5 shrink-0 text-thread" aria-hidden />
            <input
              type="search"
              autoFocus
              aria-label="Search GitHub"
              placeholder="Paste a link, or type a username or project name"
              value={text}
              onChange={(event) => setText(event.target.value)}
              className="h-14 min-w-0 grow bg-transparent text-lg outline-none placeholder:text-muted"
            />
          </div>
          {term.length > 1 ? (
            <SearchResults key={term} term={term} connected={connected} onSelect={setSelected} />
          ) : (
            <p className="text-muted">Type a GitHub username to see its repositories, or paste an address such as github.com/owner/project.</p>
          )}
        </>
      ) : (
        <Alert>Only owners and admins can connect repositories. Ask one of them to add it.</Alert>
      )}
      <Dialog open={selected !== null} onOpenChange={(isOpen) => !isOpen && setSelected(null)} title={`Connect ${selected?.name}`} description="One decision first: may AI models read this code?">
        {selected && <ConnectForm repository={selected} onCancel={() => setSelected(null)} />}
      </Dialog>
    </>
  )
}

function SearchResults({ term, connected, onSelect }: { term: string; connected: Repository[]; onSelect: (repository: GitHubRepository) => void }) {
  return (
    <QueryView query={useGitHubSearch(term)}>
      {(results) =>
        results.length === 0 ? (
          <EmptyState icon={SearchX} title="Nothing public found" text="Check the spelling. Private repositories cannot be connected yet." />
        ) : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {results.map((item, index) => {
              const existing = connected.find(({ name }) => name === item.name)
              return (
                <motion.li key={item.name} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index, 10) * 0.03 }} onPointerMove={trackPointer} className="spotlight flex items-center gap-4 rounded-xl border border-line bg-surface p-4">
                  <Avatar url={item.avatarUrl} className="size-10 rounded-lg" />
                  <div className="min-w-0 grow">
                    <p className="truncate font-medium">{item.name}</p>
                    <p className="mb-1.5 truncate text-sm text-muted">{item.description || 'No description'}</p>
                    <RepositoryFacts repository={item} />
                  </div>
                  {existing ? (
                    <ButtonLink variant="ghost" className="relative">
                      <Link to={`/app/repositories/${existing.id}`}>
                        <Check className="text-passed" aria-hidden />
                        Connected
                      </Link>
                    </ButtonLink>
                  ) : (
                    <Button variant="outline" className="relative" aria-label={`Connect ${item.name}`} onClick={() => onSelect(item)}>
                      Connect
                    </Button>
                  )}
                </motion.li>
              )
            })}
          </ul>
        )
      }
    </QueryView>
  )
}

function ConnectForm({ repository, onCancel }: { repository: GitHubRepository; onCancel: () => void }) {
  const navigate = useNavigate()
  const [isAllowed, setIsAllowed] = useState(false)
  const connect = useAction(connectRepository, `${repository.name} connected`)
  return (
    <>
      <label className="flex cursor-pointer gap-3 rounded-lg border border-line p-4 transition-colors hover:border-line-strong/50">
        <input type="checkbox" checked={isAllowed} onChange={(event) => setIsAllowed(event.target.checked)} className="mt-1 size-4 shrink-0 accent-violet" />
        <span>
          <span className="font-medium">Allow AI models to read this code</span>
          <span className="mt-1 block text-sm text-muted">{MODEL_NOTE}</span>
        </span>
      </label>
      <p className="mt-3 text-sm text-muted">Tasks need this. You can change it later on the repository page.</p>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button isLoading={connect.isPending} onClick={() => connect.mutate({ name: repository.name, allowsExternalModels: isAllowed }, { onSuccess: ({ id }) => void navigate(`/app/repositories/${id}`) })}>
          Connect repository
        </Button>
      </div>
    </>
  )
}
