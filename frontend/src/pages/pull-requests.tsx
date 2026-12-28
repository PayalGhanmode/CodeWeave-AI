import { GitMerge, GitPullRequest, GitPullRequestClosed } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { FilterBar } from '@/components/ui/controls'
import { PageHeading } from '@/components/ui/panel'
import { EmptyState, QueryView } from '@/components/ui/states'
import { LineCounts } from '@/features/review/change-browser'
import { useNow } from '@/hooks/use-now'
import { usePullRequests } from '@/hooks/use-workspace'
import type { PullRequest } from '@/types/workspace'
import { formatAgo } from '@/utils/format'

const STATUS = {
  open: { tone: 'passed', icon: GitPullRequest, label: 'Open' },
  merged: { tone: 'active', icon: GitMerge, label: 'Merged' },
  closed: { tone: 'failed', icon: GitPullRequestClosed, label: 'Closed' },
} as const

export function PullRequestsPage() {
  const now = useNow()
  const [filter, setFilter] = useState<PullRequest['status'] | 'all'>('all')
  return (
    <>
      <PageHeading title="Pull Requests" note="Changes you approved. People still review and merge them on GitHub." />
      <div className="mb-4">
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
      </div>
      <QueryView query={usePullRequests()}>
        {(pullRequests) => {
          const visible = pullRequests.filter(({ status }) => filter === 'all' || status === filter)
          if (visible.length === 0) return <EmptyState icon={GitPullRequest} title="No pull requests here" text="Approve a finished workflow to open one." />
          return (
            <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
              {visible.map(({ number, title, repositoryName, branch, status, additions, deletions, createdAt, workflowId }) => {
                const { tone, icon, label } = STATUS[status]
                return (
                  <li key={number} className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4">
                    <div className="min-w-0 basis-72 grow">
                      <p className="font-medium">
                        {title} <span className="font-normal text-muted">#{number}</span>
                      </p>
                      <p className="mt-0.5 text-sm text-muted">
                        {repositoryName}, {formatAgo(createdAt, now)}
                      </p>
                      <p className="mt-1 font-mono text-xs text-muted">{branch}</p>
                    </div>
                    <LineCounts additions={additions} deletions={deletions} />
                    <Badge tone={tone} icon={icon}>
                      {label}
                    </Badge>
                    {workflowId && (
                      <Link to={`/app/workflows/${workflowId}`} className="text-sm text-thread underline-offset-4 hover:underline">
                        View workflow
                      </Link>
                    )}
                  </li>
                )
              })}
            </ul>
          )
        }}
      </QueryView>
    </>
  )
}
