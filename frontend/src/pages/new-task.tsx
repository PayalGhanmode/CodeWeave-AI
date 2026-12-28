import { zodResolver } from '@hookform/resolvers/zod'
import { FolderGit2, Lightbulb, LockKeyhole, SquarePen } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { z } from 'zod'
import { Alert } from '@/components/ui/alert'
import { Button, ButtonLink } from '@/components/ui/button'
import { Select } from '@/components/ui/controls'
import { Field } from '@/components/ui/field'
import { PageHeading, Panel } from '@/components/ui/panel'
import { EmptyState, QueryView } from '@/components/ui/states'
import { useAccess, useAction, useBranches, useRepositories } from '@/hooks/use-workspace'
import { createWorkflow } from '@/services/workspace'
import type { Repository } from '@/types/workspace'
import { TONES } from '@/utils/tones'

const TIPS = [
  ['Say what should happen', 'Describe the result, not every step to get there.'],
  ['Say how you would check it', 'For example: a signed-out visitor gets a 401.'],
  ['Name what must not change', 'Such as a public API or a database table.'],
]

const schema = z.object({
  title: z.string().trim().min(1, 'Give the task a short title.').max(120, 'Use 120 characters or fewer.'),
  description: z.string().trim().min(20, 'Describe the change in a sentence or two, at least 20 characters.').max(10_000, 'Use 10,000 characters or fewer.'),
  repositoryId: z.string().min(1),
  branch: z.string().min(1),
})

export function NewTaskPage() {
  const { canWork } = useAccess()
  return (
    <>
      <PageHeading icon={SquarePen} tone={TONES.violet} title="New task" note="Describe a change in plain words. Nothing reaches GitHub until you approve it." />
      <QueryView query={useRepositories()}>
        {(repositories) =>
          !canWork ? (
            <EmptyState icon={LockKeyhole} title="Viewers cannot create tasks" text="Ask an owner or admin to change your role." />
          ) : repositories.length > 0 ? (
            <TaskForm repositories={repositories} />
          ) : (
            <EmptyState icon={FolderGit2} title="Connect a repository first" text="Agents need code to work on.">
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

function TaskForm({ repositories }: { repositories: Repository[] }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const initial = repositories.find(({ id }) => id === params.get('repository')) ?? repositories.find(({ allowsExternalModels }) => allowsExternalModels) ?? repositories[0]
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { title: '', description: '', repositoryId: initial?.id ?? '', branch: initial?.defaultBranch ?? 'main' },
  })
  const create = useAction(createWorkflow, 'Task added to the queue')
  const { errors } = form.formState
  const repositoryId = useWatch({ control: form.control, name: 'repositoryId' })
  const repository = repositories.find(({ id }) => id === repositoryId)
  const { data: branches = [] } = useBranches(repositoryId)
  const isBlocked = repository ? !repository.allowsExternalModels : false
  // The default branch always works, even when GitHub cannot list the others.
  const branchNames = [...new Set([repository?.defaultBranch ?? 'main', ...branches])]

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <Panel>
        <form noValidate className="space-y-5" onSubmit={form.handleSubmit((values) => create.mutate(values, { onSuccess: ({ id }) => void navigate(`/app/workflows/${id}`) }))}>
          <Field label="Title" placeholder="A few words, like a commit message" error={errors.title?.message} {...form.register('title')} />
          <div>
            <label htmlFor="task-description" className="mb-1.5 block text-sm font-medium">
              What should change?
            </label>
            <textarea
              id="task-description"
              rows={8}
              aria-invalid={errors.description ? true : undefined}
              aria-describedby={errors.description ? 'task-description-note' : undefined}
              className="w-full rounded-lg border border-line-strong/70 bg-canvas px-3 py-2.5 text-sm hover:border-line-strong aria-invalid:border-failed"
              {...form.register('description')}
            />
            {errors.description && (
              <p id="task-description-note" className="mt-1.5 text-sm text-failed">
                {errors.description.message}
              </p>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Repository"
              options={repositories.map(({ id, name }) => ({ value: id, label: name }))}
              {...form.register('repositoryId', {
                onChange: (event: { target: { value: string } }) => form.setValue('branch', repositories.find(({ id }) => id === event.target.value)?.defaultBranch ?? 'main'),
              })}
            />
            <Select label="Target branch" options={branchNames.map((name) => ({ value: name, label: name }))} {...form.register('branch')} />
          </div>
          {repository && isBlocked && (
            <Alert>
              <p className="font-medium">This repository is closed to AI models</p>

              <p className="mt-1 text-muted">An admin has to allow it before you can create tasks here.</p>
              <Link to={`/app/repositories/${repository.id}`} className="mt-2 inline-block text-thread underline underline-offset-4">
                Open data settings
              </Link>
            </Alert>
          )}
          <Button type="submit" size="lg" disabled={isBlocked} isLoading={create.isPending}>
            Add to queue
          </Button>
        </form>
      </Panel>
      <Panel>
        <Lightbulb className="size-5 text-thread" aria-hidden />
        <h2 className="mt-3 font-semibold">What makes a good task</h2>
        <dl className="mt-4 space-y-4 text-sm">
          {TIPS.map(([title, text]) => (
            <div key={title}>
              <dt className="font-medium">{title}</dt>
              <dd className="mt-0.5 text-muted">{text}</dd>
            </div>
          ))}
        </dl>
      </Panel>
    </div>
  )
}
