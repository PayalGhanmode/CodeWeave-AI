import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { useAction } from '@/hooks/use-workspace'
import { deletePlan } from '@/services/plans'
import type { Plan } from '@/types/plans'

export function DeletePlan({ plan }: { plan: Plan }) {
  const navigate = useNavigate()
  const [isOpen, setIsOpen] = useState(false)
  const remove = useAction(async (organizationId: string, id: string) => {
    await deletePlan(organizationId, id)
    // Leaves the page before the deleted plan is loaded again.
    await navigate('/app/plans')
  }, 'Plan deleted')
  return (
    <>
      <Button variant="danger" onClick={() => setIsOpen(true)}>
        <Trash2 aria-hidden />
        Delete plan
      </Button>
      <Dialog open={isOpen} onOpenChange={setIsOpen} title="Delete this plan?" description={`No more tasks start from “${plan.name}”. Tasks that already started stay, and GitHub is left as it is. This cannot be undone.`}>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setIsOpen(false)}>
            Keep it
          </Button>
          <Button variant="danger" isLoading={remove.isPending} onClick={() => remove.mutate(plan.id)}>
            Delete
          </Button>
        </div>
      </Dialog>
    </>
  )
}
