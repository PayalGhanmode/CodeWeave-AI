import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/controls'
import { Panel, PanelHeader } from '@/components/ui/panel'
import { useNow } from '@/hooks/use-now'
import { useAction } from '@/hooks/use-workspace'
import { addReviewComment } from '@/services/workspace'
import { useSession } from '@/stores/session'
import type { Workflow } from '@/types/workspace'
import { formatAgo } from '@/utils/format'

export function ReviewComments({ workflow }: { workflow: Workflow }) {
  const now = useNow()
  const author = useSession((state) => state.user?.name ?? 'You')
  const files = workflow.results.changes.map(({ path }) => path)
  const [path, setPath] = useState(files[0] ?? '')
  const [body, setBody] = useState('')
  const add = useAction(addReviewComment, 'Comment added')

  return (
    <Panel>
      <PanelHeader title="Review comments" />
      {workflow.comments.length === 0 && <p className="text-sm text-muted">No comments yet. Notes you leave here stay with this workflow.</p>}
      <ul className="space-y-4">
        {workflow.comments.map((comment) => (
          <li key={comment.id} className="rounded-lg bg-raised/60 p-4">
            <p className="flex flex-wrap gap-x-3 text-sm">
              <span className="font-medium">{comment.author}</span>
              <span className="font-mono text-xs leading-5 text-muted">{comment.path}</span>
              <span className="text-muted">{formatAgo(comment.at, now)}</span>
            </p>
            <p className="mt-1.5 max-w-prose whitespace-pre-wrap">{comment.body}</p>
          </li>
        ))}
      </ul>
      <form
        className="mt-5 space-y-3"
        onSubmit={(event) => {
          event.preventDefault()
          add.mutate({ id: workflow.id, path, author, body: body.trim() }, { onSuccess: () => setBody('') })
        }}
      >
        <Select label="File" value={path} onChange={(event) => setPath(event.target.value)} options={files.map((file) => ({ value: file, label: file }))} className="max-w-sm" />
        <div>
          <label htmlFor="review-comment" className="mb-1.5 block text-sm font-medium">
            Comment
          </label>
          <textarea id="review-comment" rows={3} value={body} onChange={(event) => setBody(event.target.value)} className="w-full rounded-lg border border-line-strong/70 bg-canvas px-3 py-2 text-sm" />
        </div>
        <Button type="submit" variant="outline" disabled={!body.trim()} isLoading={add.isPending}>
          Add comment
        </Button>
      </form>
    </Panel>
  )
}
