import { ArrowDown, ArrowUp, Pencil, Plus, Quote, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { useAction } from '@/hooks/use-workspace'
import { savePlanTasks } from '@/services/plans'
import type { Plan, PlanTaskDraft } from '@/types/plans'

const EMPTY: PlanTaskDraft = { title: '', description: '', source: '' }
const MAX_TASKS = 30

/** The suggested tasks. Every change is saved at once. */
export function TaskEditor({ plan, canEdit }: { plan: Plan; canEdit: boolean }) {
  const { tasks } = plan
  // The position being edited. One past the end adds a task.
  const [editing, setEditing] = useState<number | null>(null)
  const save = useAction(savePlanTasks)
  const store = (next: PlanTaskDraft[]) => save.mutate({ id: plan.id, tasks: next }, { onSuccess: () => setEditing(null) })
  const move = (from: number, to: number) => {
    const next = [...tasks]
    next.splice(to, 0, ...next.splice(from, 1))
    store(next)
  }

  return (
    <>
      <ol className="space-y-3">
        {tasks.map((task, index) => (
          <li key={task.id} className="flex gap-4 rounded-xl border border-line bg-surface p-5 lit max-sm:flex-col">
            <span aria-hidden className="grid size-8 shrink-0 place-content-center rounded-lg bg-violet/16 text-sm font-semibold text-thread">
              {index + 1}
            </span>
            <div className="min-w-0 grow">
              <h3 className="font-semibold">{task.title}</h3>
              <p className="mt-1 max-w-prose text-sm whitespace-pre-wrap text-muted">{task.description}</p>
              {task.source && (
                <p className="mt-3 flex gap-2 text-xs text-muted">
                  <Quote className="size-3.5 shrink-0 text-thread" aria-hidden />
                  <span>
                    <span className="sr-only">From your project: </span>
                    {task.source}
                  </span>
                </p>
              )}
            </div>
            {canEdit && (
              <div className="flex shrink-0 items-start">
                <Button variant="ghost" size="icon" aria-label={`Move ${task.title} up`} title="Move up" disabled={index === 0 || save.isPending} onClick={() => move(index, index - 1)}>
                  <ArrowUp aria-hidden />
                </Button>
                <Button variant="ghost" size="icon" aria-label={`Move ${task.title} down`} title="Move down" disabled={index === tasks.length - 1 || save.isPending} onClick={() => move(index, index + 1)}>
                  <ArrowDown aria-hidden />
                </Button>
                <Button variant="ghost" size="icon" aria-label={`Edit ${task.title}`} title="Edit" onClick={() => setEditing(index)}>
                  <Pencil aria-hidden />
                </Button>
                <Button variant="ghost" size="icon" className="hover:text-failed" aria-label={`Remove ${task.title}`} title="Remove" disabled={save.isPending} onClick={() => store(tasks.filter((_, position) => position !== index))}>
                  <Trash2 aria-hidden />
                </Button>
              </div>
            )}
          </li>
        ))}
      </ol>
      {canEdit && tasks.length < MAX_TASKS && (
        <Button variant="outline" className="mt-3" onClick={() => setEditing(tasks.length)}>
          <Plus aria-hidden />
          Add a task
        </Button>
      )}
      {editing !== null && (
        <TaskDialog
          task={tasks[editing] ?? EMPTY}
          isNew={editing === tasks.length}
          isSaving={save.isPending}
          onClose={() => setEditing(null)}
          onSave={(task) => store(tasks.toSpliced(editing, 1, { ...EMPTY, ...tasks[editing], ...task } as Plan['tasks'][number]))}
        />
      )}
    </>
  )
}

interface TaskDialogProps {
  task: PlanTaskDraft
  isNew: boolean
  isSaving: boolean
  onClose: () => void
  onSave: (task: Pick<PlanTaskDraft, 'title' | 'description'>) => void
}

function TaskDialog({ task, isNew, isSaving, onClose, onSave }: TaskDialogProps) {
  const [title, setTitle] = useState(task.title)
  const [description, setDescription] = useState(task.description)
  const isComplete = title.trim().length > 0 && description.trim().length >= 20
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={isNew ? 'Add a task' : 'Edit this task'} description="The agents only see this text and your code, so name everything they need.">
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          onSave({ title: title.trim(), description: description.trim() })
        }}
      >
        <Field label="Title" value={title} maxLength={120} onChange={(event) => setTitle(event.target.value)} />
        <div>
          <label htmlFor="plan-task-description" className="mb-1.5 block text-sm font-medium">
            What should be built?
          </label>
          <textarea
            id="plan-task-description"
            rows={8}
            maxLength={10_000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className="w-full rounded-lg border border-line-strong/70 bg-canvas px-3 py-2 text-sm"
          />
          <p className="mt-1.5 text-sm text-muted">At least 20 characters.</p>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
          <Button type="submit" disabled={!isComplete} isLoading={isSaving}>
            Save task
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
