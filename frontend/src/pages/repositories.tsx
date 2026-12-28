import { ArrowLeft, FolderGit2, Globe, Lock, Plus, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { LazyCodeViewer } from '@/components/code/lazy'
import { Badge } from '@/components/ui/badge'
import { Button, ButtonLink } from '@/components/ui/button'
import { FilterBar, Progress, Switch } from '@/components/ui/controls'
import { inputStyles } from '@/components/ui/field'
import { PageHeading, Panel, PanelHeader } from '@/components/ui/panel'
import { EmptyState, QueryView } from '@/components/ui/states'
import { WorkflowRow } from '@/features/workflows/workflow-row'
import { useNow } from '@/hooks/use-now'
import { useAction, useAvailableRepositories, useRepositories, useWorkflows } from '@/hooks/use-workspace'
import { connectRepository, reindexRepository, setExternalModels } from '@/services/workspace'
import type { AvailableRepository, Repository } from '@/types/workspace'
import { cn } from '@/utils/cn'
import { formatAgo } from '@/utils/format'

const matches = (search: string) => (item: { name: string; description: string }) => `${item.name} ${item.description}`.toLowerCase().includes(search.trim().toLowerCase())

function Visibility({ isPrivate }: { isPrivate: boolean }) {
  return <Badge icon={isPrivate ? Lock : Globe}>{isPrivate ? 'Private' : 'Public'}</Badge>
}

export function RepositoriesPage() {
  const [search, setSearch] = useState('')
  return (
    <>
      <PageHeading title="Repositories" note="Code your agents can read and propose changes to.">
        <ButtonLink>
          <Link to="/app/repositories/connect">
            <Plus aria-hidden />
            Connect repository
          </Link>
        </ButtonLink>
      </PageHeading>
      <input type="search" aria-label="Search repositories" placeholder="Search repositories" value={search} onChange={(event) => setSearch(event.target.value)} className={cn(inputStyles, 'mb-4 max-w-xs')} />
      <QueryView query={useRepositories()}>
        {(repositories) => {
          const visible = repositories.filter(matches(search))
          if (visible.length === 0) return <EmptyState icon={FolderGit2} title="No repositories found" text={search ? 'Try a shorter search.' : 'Connect one to get started.'} />
          return (
            <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {visible.map((repository) => (
                <RepositoryCard key={repository.id} repository={repository} />
              ))}
            </ul>
          )
        }}
      </QueryView>
    </>
  )
}

function RepositoryCard({ repository }: { repository: Repository }) {
  const now = useNow()
  const { id, name, description, language, isPrivate, index } = repository
  return (
    <li>
      <Link to={`/app/repositories/${id}`} className="flex h-full flex-col rounded-xl border border-line bg-surface p-5 transition-colors hover:border-line-strong/60 hover:bg-raised/50">
        <span className="flex items-start justify-between gap-3">
          <span className="font-semibold">{name}</span>
          <Visibility isPrivate={isPrivate} />
        </span>
        <span className="mt-1.5 mb-5 text-sm text-muted">{description}</span>
        <span className="mt-auto flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
          <span>{language}</span>
          <span>{index.files} files</span>
          <span>{index.status === 'indexing' ? `Indexing, ${Math.round(index.progress * 100)}%` : `Indexed ${formatAgo(index.at, now)}`}</span>
        </span>
      </Link>
    </li>
  )
}

export function RepositoryDetailPage() {
  const { repositoryId } = useParams()
  return (
    <>
      <Link to="/app/repositories" className="mb-4 inline-flex items-center gap-2 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden />
        All repositories
      </Link>
      <QueryView query={useRepositories()}>
        {(repositories) => {
          const repository = repositories.find(({ id }) => id === repositoryId)
          return repository ? <RepositoryDetail repository={repository} /> : <EmptyState icon={FolderGit2} title="Repository not found" text="It may have been disconnected." />
        }}
      </QueryView>
    </>
  )
}

function RepositoryDetail({ repository }: { repository: Repository }) {
  const now = useNow()
  const [tab, setTab] = useState<'overview' | 'files' | 'workflows'>('overview')
  const reindex = useAction(reindexRepository, 'Indexing started')
  const { data: workflows = [] } = useWorkflows()
  const own = workflows.filter(({ repositoryId }) => repositoryId === repository.id)
  const { index, health } = repository
  const isIndexing = index.status === 'indexing'

  return (
    <>
      <PageHeading title={repository.name} note={repository.description}>
        <Button variant="outline" disabled={isIndexing} onClick={() => reindex.mutate(repository.id)}>
          <RefreshCw className={cn(isIndexing && 'animate-spin')} aria-hidden />
          {isIndexing ? 'Indexing' : 'Update index'}
        </Button>
        <ButtonLink>
          <Link to={`/app/tasks/new?repository=${repository.id}`}>Create AI Task</Link>
        </ButtonLink>
      </PageHeading>
      <div className="mb-4">
        <FilterBar
          label="Repository view"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'overview', label: 'Overview' },
            { value: 'files', label: 'Files' },
            { value: 'workflows', label: `Workflows (${own.length})` },
          ]}
        />
      </div>
      {tab === 'overview' && (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Panel>
            <PanelHeader title="Search index" note="Agents use this to find relevant code." />
            {isIndexing ? (
              <>
                <Progress value={index.progress} label="Indexing progress" />
                <p className="mt-2 text-sm text-muted">Reading files, {Math.round(index.progress * 100)}% done</p>
              </>
            ) : (
              <Facts
                items={[
                  ['Status', 'Up to date'],
                  ['Last indexed', formatAgo(index.at, now)],
                  ['Commit', index.commit],
                  ['Files', String(index.files)],
                ]}
              />
            )}
          </Panel>
          <Panel>
            <PanelHeader title="Health" />
            <Facts
              items={[
                ['Test coverage', health.tests ? `${health.tests}%` : 'Not measured yet'],
                ['Documented functions', health.docs ? `${health.docs}%` : 'Not measured yet'],
                ['Open findings', String(health.openFindings)],
              ]}
            />
          </Panel>
          <Panel>
            <PanelHeader title="Branches" />
            <Facts items={repository.branches.map(({ name, updatedAt }) => [name === repository.defaultBranch ? `${name} (default)` : name, `Updated ${formatAgo(updatedAt, now)}`])} />
          </Panel>
          <DataAccess repository={repository} />
        </div>
      )}
      {tab === 'files' && <FileExplorer repository={repository} />}
      {tab === 'workflows' &&
        (own.length > 0 ? (
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {own.map((workflow) => (
              <WorkflowRow key={workflow.id} workflow={workflow} />
            ))}
          </ul>
        ) : (
          <EmptyState icon={FolderGit2} title="No workflows yet" text="Create a task to put agents to work on this repository." />
        ))}
    </>
  )
}

function Facts({ items }: { items: string[][] }) {
  return (
    <dl className="space-y-3 text-sm">
      {items.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-4">
          <dt className="text-muted">{label}</dt>
          <dd className="text-right font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function DataAccess({ repository }: { repository: Repository }) {
  const update = useAction(setExternalModels, 'Data access updated')
  return (
    <Panel>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-semibold">Allow outside AI models</h2>
          <p className="mt-1.5 text-sm text-muted">
            Code from this repository is sent to your model provider. On the free Gemini tier, Google may use it to improve its products and people may review it. Keep this off for confidential code.
          </p>
        </div>
        <Switch
          label="Allow outside AI models"
          checked={repository.allowsExternalModels}
          disabled={update.isPending}
          onCheckedChange={(isAllowed) => update.mutate({ id: repository.id, isAllowed })}
        />
      </div>
    </Panel>
  )
}

function FileExplorer({ repository }: { repository: Repository }) {
  const [path, setPath] = useState(repository.files[0]?.path)
  const file = repository.files.find((item) => item.path === path)
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <ul aria-label="Files" className="border-line p-2 max-lg:border-b lg:border-r">
        {repository.files.map((item) => (
          <li key={item.path}>
            <button
              type="button"
              aria-pressed={item.path === path}
              onClick={() => setPath(item.path)}
              className={cn('w-full rounded-lg px-3 py-2 text-left font-mono text-xs transition-colors', item.path === path ? 'bg-raised text-ink' : 'text-muted hover:bg-raised/60 hover:text-ink')}
            >
              {item.path}
            </button>
          </li>
        ))}
      </ul>
      <div className="h-[28rem]">{file && <LazyCodeViewer {...file} />}</div>
    </div>
  )
}

export function ConnectRepositoryPage() {
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<AvailableRepository | null>(null)
  return (
    <>
      <Link to="/app/repositories" className="mb-4 inline-flex items-center gap-2 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden />
        All repositories
      </Link>
      <PageHeading title="Connect a repository" note="These are example repositories. Your real ones appear here once the GitHub App is set up." />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel>
          <PanelHeader title="1. Choose a repository" />
          <input type="search" aria-label="Search available repositories" placeholder="Search" value={search} onChange={(event) => setSearch(event.target.value)} className={cn(inputStyles, 'mb-3')} />
          <QueryView query={useAvailableRepositories()}>
            {(available) => {
              const visible = available.filter(matches(search))
              if (visible.length === 0) return <p className="py-4 text-muted">{available.length ? 'No repository matches that search.' : 'Every example repository is connected.'}</p>
              return (
                <ul className="space-y-2">
                  {visible.map((item) => (
                    <li key={item.name}>
                      <button
                        type="button"
                        aria-pressed={selected?.name === item.name}
                        onClick={() => setSelected(item)}
                        className={cn('w-full rounded-lg border px-4 py-3 text-left transition-colors', selected?.name === item.name ? 'border-violet bg-violet/12' : 'border-line hover:border-line-strong/60 hover:bg-raised/50')}
                      >
                        <span className="flex items-center justify-between gap-3">
                          <span className="font-medium">{item.name}</span>
                          <Visibility isPrivate={item.isPrivate} />
                        </span>
                        <span className="mt-1 block text-sm text-muted">{item.description}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )
            }}
          </QueryView>
        </Panel>
        {selected ? (
          <ConnectForm key={selected.name} repository={selected} />
        ) : (
          <Panel>
            <PanelHeader title="2. Decide who may see the code" />
            <p className="text-muted">Choose a repository first.</p>
          </Panel>
        )}
      </div>
    </>
  )
}

function ConnectForm({ repository }: { repository: AvailableRepository }) {
  const navigate = useNavigate()
  const [isAllowed, setIsAllowed] = useState(!repository.isPrivate)
  const connect = useAction(connectRepository, `${repository.name} connected`)
  return (
    <Panel>
      <PanelHeader title="2. Decide who may see the code" />
      <label className="flex cursor-pointer gap-3">
        <input type="checkbox" checked={isAllowed} onChange={(event) => setIsAllowed(event.target.checked)} className="mt-1 size-4 shrink-0 accent-violet" />
        <span>
          <span className="font-medium">Allow outside AI models to read this code</span>
          <span className="mt-1 block text-sm text-muted">
            On the free Gemini tier, Google may use the code to improve its products and people may review it.
            {repository.isPrivate && ' This repository is private, so leave this off unless your team agrees.'}
          </span>
        </span>
      </label>
      {!isAllowed && <p className="mt-4 text-sm text-muted">Agents cannot start tasks here until this is allowed. You can change it later.</p>}
      <Button
        className="mt-6"
        isLoading={connect.isPending}
        onClick={() => connect.mutate({ name: repository.name, allowsExternalModels: isAllowed }, { onSuccess: (id) => void navigate(`/app/repositories/${id}`) })}
      >
        Connect {repository.name}
      </Button>
    </Panel>
  )
}
