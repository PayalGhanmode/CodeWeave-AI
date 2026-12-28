import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Check, ChevronsUpDown, Plus } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { useOrganizations } from '@/hooks/use-organizations'
import { createOrganization } from '@/services/organizations'
import { useWorkspace } from '@/stores/workspace'
import type { Organization } from '@/types/api'
import { showApiErrors } from '@/utils/form-errors'

const itemStyles = 'flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm outline-none data-highlighted:bg-raised'

export function OrganizationSwitcher() {
  const { data = [], current, isSuccess } = useOrganizations()
  const select = useWorkspace((state) => state.select)
  const [isCreating, setIsCreating] = useState(false)

  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger
          disabled={!isSuccess}
          className="flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-line bg-surface lit px-3 text-left text-sm transition-colors hover:bg-raised"
        >
          <span className="truncate">
            <span className="sr-only">Organization: </span>
            {current?.name ?? (isSuccess ? 'No organization' : 'Loading')}
          </span>
          <ChevronsUpDown className="size-4 shrink-0 text-muted" aria-hidden />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={6}
            className="z-30 max-h-80 w-(--radix-dropdown-menu-trigger-width) min-w-56 overflow-y-auto rounded-lg border border-line bg-surface p-1 shadow-xl shadow-black/40"
          >
            <DropdownMenu.RadioGroup value={current?.id} onValueChange={select}>
              {data.map((organization) => (
                <DropdownMenu.RadioItem key={organization.id} value={organization.id} className={itemStyles}>
                  <span className="grow truncate">{organization.name}</span>
                  <DropdownMenu.ItemIndicator>
                    <Check className="size-4 text-thread" aria-hidden />
                  </DropdownMenu.ItemIndicator>
                </DropdownMenu.RadioItem>
              ))}
            </DropdownMenu.RadioGroup>
            <DropdownMenu.Separator className="my-1 h-px bg-line" />
            <DropdownMenu.Item className={itemStyles} onSelect={() => setIsCreating(true)}>
              <Plus className="size-4 text-muted" aria-hidden />
              New organization
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <Dialog
        open={isCreating}
        onOpenChange={setIsCreating}
        title="New organization"
        description="Repositories, runs and members belong to one organization and are not shared with others."
      >
        <CreateOrganizationForm onDone={() => setIsCreating(false)} />
      </Dialog>
    </>
  )
}

const schema = z.object({ name: z.string().trim().min(1, 'Enter a name.').max(120, 'Use 120 characters or fewer.') })

function CreateOrganizationForm({ onDone }: { onDone: () => void }) {
  const queryClient = useQueryClient()
  const select = useWorkspace((state) => state.select)
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { name: '' } })
  const create = useMutation({
    mutationFn: createOrganization,
    onSuccess: (organization) => {
      queryClient.setQueryData<Organization[]>(['organizations'], (all = []) => [organization, ...all])
      select(organization.id)
      onDone()
    },
    onError: (error) => showApiErrors(form, error),
  })
  const { errors } = form.formState

  return (
    <form noValidate onSubmit={form.handleSubmit((values) => create.mutate(values))} className="space-y-5">
      {errors.root && <Alert>{errors.root.message}</Alert>}
      <Field label="Name" autoComplete="organization" error={errors.name?.message} {...form.register('name')} />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" isLoading={create.isPending}>
          Create organization
        </Button>
      </div>
    </form>
  )
}
