import { FileText, Upload, X } from 'lucide-react'
import { useId, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/controls'
import { Field } from '@/components/ui/field'
import { useAction } from '@/hooks/use-workspace'
import { ApiError } from '@/services/api'
import { createPlan } from '@/services/plans'
import type { Repository } from '@/types/workspace'

const MAX_FILES = 5
const MAX_BYTES = 5 * 1024 * 1024

export function PlanForm({ repositories }: { repositories: Repository[] }) {
  const id = useId()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [fileProblem, setFileProblem] = useState('')
  const [repositoryId, setRepositoryId] = useState((repositories.find(({ allowsExternalModels }) => allowsExternalModels) ?? repositories[0])?.id ?? '')
  const [isAllowed, setIsAllowed] = useState(false)
  const create = useAction(createPlan)

  const repository = repositories.find((item) => item.id === repositoryId)
  const isBlocked = repository ? !repository.allowsExternalModels : true
  const hasContent = files.length > 0 || description.trim().length >= 40
  const fields = create.error instanceof ApiError ? create.error.fields : {}

  function addFiles(added: File[]) {
    const tooLarge = added.find(({ size }) => size > MAX_BYTES)
    const next = [...files, ...added.filter(({ size }) => size <= MAX_BYTES)]
    setFileProblem(tooLarge ? `${tooLarge.name} is larger than 5 MB.` : next.length > MAX_FILES ? `Only the first ${MAX_FILES} files were added.` : '')
    setFiles(next.slice(0, MAX_FILES))
  }

  return (
    <form
      noValidate
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault()
        create.mutate({ name: name.trim(), description: description.trim(), repositoryId, files, isAllowed }, { onSuccess: (plan) => void navigate(`/app/plans/${plan.id}`) })
      }}
    >
      <Field label="Project name" placeholder="For example: Online shop" value={name} maxLength={120} error={fields.name?.[0]} onChange={(event) => setName(event.target.value)} />
      <div>
        <label htmlFor={`${id}-text`} className="mb-1.5 block text-sm font-medium">
          What do you want to build?
        </label>
        <textarea
          id={`${id}-text`}
          rows={8}
          maxLength={30_000}
          value={description}
          placeholder={'Features: sign up, log in, log out, roles for admin and customer...\nTechnology: Django with SQLite'}
          aria-describedby={`${id}-note`}
          onChange={(event) => setDescription(event.target.value)}
          className="w-full rounded-lg border border-line-strong/70 bg-canvas px-3 py-2.5 text-sm placeholder:text-muted hover:border-line-strong"
        />
        <p id={`${id}-note`} className="mt-1.5 text-sm text-muted">
          {fields.description?.[0] ?? 'Write at least 40 characters, add documents, or do both.'}
        </p>
      </div>
      <div>
        <p className="mb-1.5 text-sm font-medium">Documents (optional)</p>
        <label
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault()
            addFiles([...event.dataTransfer.files])
          }}
          className="grid cursor-pointer justify-items-center gap-1 rounded-xl border border-dashed border-line-strong/70 bg-canvas px-4 py-8 text-center text-sm transition-colors focus-within:border-violet hover:border-violet"
        >
          <Upload className="mb-1 size-5 text-thread" aria-hidden />
          <span className="font-medium">Choose files or drop them here</span>
          <span className="text-muted">PDF, Word (.docx), text or Markdown. Up to 5 files of 5 MB each.</span>
          <input
            type="file"
            multiple
            accept=".pdf,.docx,.txt,.md"
            aria-label="Add documents"
            className="sr-only"
            onChange={(event) => {
              addFiles([...(event.target.files ?? [])])
              // Lets the same file be chosen again after it was removed.
              event.target.value = ''
            }}
          />
        </label>
        {files.length > 0 && (
          <ul className="mt-3 space-y-2">
            {files.map((file, index) => (
              <li key={`${file.name}-${index}`} className="flex items-center gap-3 rounded-lg bg-raised px-3 py-1.5 text-sm">
                <FileText className="size-4 shrink-0 text-thread" aria-hidden />
                <span className="min-w-0 grow truncate">{file.name}</span>
                <Button variant="ghost" size="icon" aria-label={`Remove ${file.name}`} onClick={() => setFiles(files.filter((_, position) => position !== index))}>
                  <X aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        )}
        {(fileProblem || fields.files?.[0]) && (
          <p role="alert" className="mt-2 text-sm text-failed">
            {fileProblem || fields.files?.[0]}
          </p>
        )}
      </div>
      <Select label="Repository" hint="The code will be written here. It may still be empty." value={repositoryId} onChange={(event) => setRepositoryId(event.target.value)} options={repositories.map((item) => ({ value: item.id, label: item.name }))} />
      {repository && isBlocked && (
        <Alert>
          <p className="font-medium">This repository is closed to AI models</p>
          <Link to={`/app/repositories/${repository.id}`} className="mt-1 inline-block text-thread underline underline-offset-4">
            Open data settings
          </Link>
        </Alert>
      )}
      <label className="flex cursor-pointer gap-3 rounded-xl border border-line bg-raised/40 p-4 text-sm">
        <input type="checkbox" checked={isAllowed} onChange={(event) => setIsAllowed(event.target.checked)} className="mt-0.5 size-4 shrink-0 accent-violet" />
        <span>
          <span className="font-medium">Send this text to Google Gemini</span>
          <span className="mt-0.5 block text-muted">
            On the free tier, Google may use it to improve its products. Leave out passwords, customer data and anything confidential. The text stays in CodeWeave until you delete the plan. The files themselves are not kept.
          </span>
        </span>
      </label>
      <Button type="submit" size="lg" disabled={!name.trim() || !hasContent || !isAllowed || isBlocked} isLoading={create.isPending}>
        Suggest tasks
      </Button>
    </form>
  )
}
