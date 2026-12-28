import { ExternalLink, FolderGit2, GitMerge, GitPullRequest, GitPullRequestClosed } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Alert } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button'
import { FilterBar } from '@/components/ui/controls'
import { PageHeading } from '@/components/ui/panel'
import { EmptyState, QueryView, Skeleton } from '@/components/ui/states'
import { Avatar } from '@/features/repositories/repository-parts'
import { useNow } from '@/hooks/use-now'
import { usePullRequests, useRepositories } from '@/hooks/use-workspace'
import type { PullRequest, Repository } from '@/types/workspace'
import { formatAgo } from '@/utils/format'
import { TONES } from '@/utils/tones'

const STATUS = {
  open: { tone: 'passed', icon: GitPullRequest, label: 'Open' },
  merged: { tone: 'active', icon: GitMerge, label: 'Merged' },
  closed: { tone: 'failed', icon: GitPullRequestClosed, label: 'Closed' },
} as const

export function PullRequestsPage() {
  return (
    <>
      <PageHeading icon={GitPullRequest} tone={TONES.indigo} title="Pull requests" note="The latest from your connected repositories, straight from GitHub." />
      <QueryView query={useRepositories()}>
        {(repositories) =>
          repositories.length > 0 ? (
            <PullRequestList repositories={repositories} />
          ) : (
            <EmptyState icon={FolderGit2} title="Connect a repository first" text="Its pull requests appear here.">
              <ButtonLink>
                <Link to="/app/repositories/connect">Connect repository</Link>
              </ButtonLink>
            </EmptyState>
          )
        }
      </QueryView>
    </>
  )
}

function PullRequestList({ repositories }: { repositories: Repository[] }) {
  const now = useNow()
  const [filter, setFilter] = useState<PullRequest['status'] | 'all'>('all')
  const { items, isPending, error } = usePullRequests(repositories)
  const all = items.flatMap(({ repository, data }) => data.map((item) => ({ ...item, repository: repository.name }))).toSorted((a, b) => b.createdAt - a.createdAt)
  const visible = all.filter(({ status }) => filter === 'all' || status === filter)

  return (
    <div className="space-y-4">
      <FilterBar
        label="Status"
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: 'All' },
          { value: 'open', label: 'Open' },
          { value: 'merged', label: 'Merged' },
          { value: 'closed', label: 'Closed' },
        ]}
      />
      {error && <Alert>{error}</Alert>}
      {isPending && <Skeleton rows={5} />}
      {!isPending && visible.length === 0 && !error && <EmptyState icon={GitPullRequest} title="No pull requests here" text="Nothing in your repositories matches this filter." />}
      {visible.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {visible.map(({ repository, number, title, author, avatarUrl, branch, status, isDraft, createdAt, url }) => {
            const { tone, icon, label } = STATUS[status]
            return (
              <li key={url}>
                <a href={url} target="_blank" rel="noreferrer" className="group flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-sm transition-colors hover:bg-raised/60">
                  <Avatar url={avatarUrl} className="size-8 rounded-full" />
                  <span className="min-w-0 grow basis-60">
                    <span className="block truncate font-medium">
                      {title} <span className="font-normal text-muted">#{number}</span>
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-muted">
                      {repository}, {author}, {formatAgo(createdAt, now)}
                    </span>
                  </span>
                  <span className="max-w-48 truncate font-mono text-xs text-muted max-lg:hidden">{branch}</span>
                  <Badge tone={isDraft && status === 'open' ? 'neutral' : tone} icon={icon}>
                    {isDraft && status === 'open' ? 'Draft' : label}
                  </Badge>
                  <ExternalLink className="size-4 text-muted opacity-0 transition-opacity group-hover:opacity-100 max-md:hidden" aria-label="Opens GitHub" />
                </a>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
