import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { useAccess, useAction } from '@/hooks/use-workspace'
import { deleteWorkflow } from '@/services/workspace'
import { useSession } from '@/stores/session'
import type { Workflow } from '@/types/workspace'

/** Shown to people who may delete this task. A running task has to be cancelled first. */
export function DeleteTask({ workflow, isCompact = false, onDeleted }: { workflow: Workflow; isCompact?: boolean; onDeleted?: () => void }) {
  const { canWork, canManage } = useAccess()
  const userId = useSession(({ user }) => user?.id)
  const [isOpen, setIsOpen] = useState(false)
  const remove = useAction(async (organizationId: string, id: string) => {
    await deleteWorkflow(organizationId, id)
    // Leaves the page before the deleted task is loaded again.
    onDeleted?.()
  }, 'Task deleted')

  if (workflow.status === 'running' || !(canManage || (canWork && workflow.createdById === userId))) return null
  return (
    <>
      {isCompact ? (
        <Button variant="ghost" size="icon" className="hover:text-failed" aria-label={`Delete ${workflow.title}`} title="Delete" onClick={() => setIsOpen(true)}>
          <Trash2 aria-hidden />
        </Button>
      ) : (
        <Button variant="danger" onClick={() => setIsOpen(true)}>
          <Trash2 aria-hidden />
          Delete
        </Button>
      )}
      <Dialog
        open={isOpen}
        onOpenChange={setIsOpen}
        title="Delete this task?"
        description={`“${workflow.title}” and its results are removed for everyone, and this cannot be undone.${workflow.pullRequestUrl ? ' Its pull request stays on GitHub.' : ''}`}
      >
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setIsOpen(false)}>
            Keep it
          </Button>
          <Button variant="danger" isLoading={remove.isPending} onClick={() => remove.mutate(workflow.id)}>
            Delete task
          </Button>
        </div>
      </Dialog>
    </>
  )
}
