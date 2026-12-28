import { zodResolver } from '@hookform/resolvers/zod'
import { FolderGit2, ShieldAlert } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { z } from 'zod'
import { Alert } from '@/components/ui/alert'
import { Button, ButtonLink } from '@/components/ui/button'
import { Select } from '@/components/ui/controls'
import { Field } from '@/components/ui/field'
import { PageHeading, Panel } from '@/components/ui/panel'
import { EmptyState, QueryView } from '@/components/ui/states'
import { useAction, useLlmConfig, useRepositories } from '@/hooks/use-workspace'
import { createWorkflow } from '@/services/workspace'
import type { Repository } from '@/types/workspace'

const EXAMPLES = [
  { title: 'Add JWT authentication', description: 'Add JWT authentication with refresh token rotation. Write unit tests and update the API documentation.' },
  { title: 'Speed up a slow list', description: 'The order list is slow for customers with many orders. Add pagination and remove repeated database queries.' },
  { title: 'Improve error messages', description: 'Return a clear error message and the right status code when a refund was already made. Cover it with tests.' },
]

const schema = z.object({
  title: z.string().trim().min(1, 'Give the task a short title.').max(120, 'Use 120 characters or fewer.'),
  description: z.string().trim().min(20, 'Describe the change in a sentence or two, at least 20 characters.'),
  repositoryId: z.string().min(1),
  branch: z.string().min(1),
})

export function NewTaskPage() {
  return (
    <>
      <PageHeading title="Create AI Task" note="Describe a change in plain words. The agents ask for your approval before anything reaches GitHub." />
      <QueryView query={useRepositories()}>
        {(repositories) =>
          repositories.length > 0 ? (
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
  const initial = repositories.find(({ id }) => id === params.get('repository')) ?? repositories[0]
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { title: '', description: '', repositoryId: initial?.id ?? '', branch: initial?.defaultBranch ?? 'main' },
  })
  const { data: llm } = useLlmConfig()
  const create = useAction(createWorkflow, 'Agents started working')
  const { errors } = form.formState
  const repositoryId = useWatch({ control: form.control, name: 'repositoryId' })
  const repository = repositories.find(({ id }) => id === repositoryId)
  const isBlocked = repository ? !repository.allowsExternalModels : false

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <Panel>
        <form noValidate className="space-y-5" onSubmit={form.handleSubmit((values) => create.mutate(values, { onSuccess: (id) => void navigate(`/app/workflows/${id}`) }))}>
          <Field label="Title" placeholder="Add JWT authentication" error={errors.title?.message} {...form.register('title')} />
          <div>
            <label htmlFor="task-description" className="mb-1.5 block text-sm font-medium">
              What should change?
            </label>
            <textarea
              id="task-description"
              rows={6}
              aria-invalid={errors.description ? true : undefined}
              aria-describedby="task-description-note"
              className="w-full rounded-lg border border-line-strong/70 bg-canvas px-3 py-2.5 text-sm hover:border-line-strong aria-invalid:border-failed"
              {...form.register('description')}
            />
            <p id="task-description-note" className={`mt-1.5 text-sm ${errors.description ? 'text-failed' : 'text-muted'}`}>
              {errors.description?.message ?? 'Say what you expect, how you would check it, and anything the agents must not touch.'}
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Repository"
              options={repositories.map(({ id, name }) => ({ value: id, label: name }))}
              {...form.register('repositoryId', {
                onChange: (event: { target: { value: string } }) => form.setValue('branch', repositories.find(({ id }) => id === event.target.value)?.defaultBranch ?? 'main'),
              })}
            />
            <Select label="Target branch" options={(repository?.branches ?? []).map(({ name }) => ({ value: name, label: name }))} {...form.register('branch')} />
          </div>
          {repository && isBlocked && (
            <Alert>
              <p className="flex items-center gap-2 font-medium">
                <ShieldAlert className="size-4" aria-hidden />
                This private repository is blocked from outside models
              </p>
              <p className="mt-1 text-muted">An admin has to allow it before agents can read this code.</p>
              <Link to={`/app/repositories/${repository.id}`} className="mt-2 inline-block text-thread underline underline-offset-4">
                Open data settings
              </Link>
            </Alert>
          )}
          <Button type="submit" size="lg" disabled={isBlocked} isLoading={create.isPending}>
            Start agents
          </Button>
        </form>
      </Panel>
      <div className="space-y-4">
        <Panel>
          <h2 className="font-semibold">Not sure what to ask?</h2>
          <p className="mt-1 text-sm text-muted">Start from an example and change it.</p>
          <ul className="mt-3 space-y-2">
            {EXAMPLES.map((example) => (
              <li key={example.title}>
                <button
                  type="button"
                  className="w-full rounded-lg border border-line bg-raised/40 px-3.5 py-2.5 text-left text-sm transition-colors hover:border-violet/60 hover:bg-raised"
                  onClick={() => {
                    form.setValue('title', example.title, { shouldValidate: true })
                    form.setValue('description', example.description, { shouldValidate: true })
                  }}
                >
                  {example.title}
                </button>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel>
          <h2 className="font-semibold">Before you start</h2>
          <ul className="mt-3 list-disc space-y-2 pl-4 text-sm text-muted marker:text-line-strong">
            <li>This is a simulation for now. Every new task plays the same example change.</li>
            <li>Agents will use {llm?.primary ?? 'the default model'}.</li>
            <li>They stop after 3 rounds of rework, and always before publishing.</li>
          </ul>
        </Panel>
      </div>
    </div>
  )
}
