import { zodResolver } from '@hookform/resolvers/zod'
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Field, inputStyles } from '@/components/ui/field'
import { useOrganizations } from '@/hooks/use-organizations'
import { PageHeading } from '@/layouts/app-layout'
import { addMember, changeRole, cursorFrom, listMembers, removeMember } from '@/services/organizations'
import { useSession } from '@/stores/session'
import type { Member, Organization, Role } from '@/types/api'
import { cn } from '@/utils/cn'
import { errorMessage, showApiErrors } from '@/utils/form-errors'

const ROLES: Role[] = ['owner', 'admin', 'member', 'viewer']
const ROLE_LABELS: Record<Role, string> = { owner: 'Owner', admin: 'Admin', member: 'Member', viewer: 'Viewer' }

/** Mirrors the server rules so the page offers only what will work. The server still decides. */
function assignableRoles(role: Role): Role[] {
  if (role === 'owner') return ROLES
  return role === 'admin' ? ROLES.filter((option) => option !== 'owner') : []
}

export function MembersPage() {
  const { current } = useOrganizations()
  if (!current) return <p role="status" className="text-muted">Loading members</p>
  return <Members key={current.id} organization={current} />
}

function Members({ organization }: { organization: Organization }) {
  const queryClient = useQueryClient()
  const userId = useSession((state) => state.user?.id)
  const [removing, setRemoving] = useState<Member | null>(null)
  const roles = assignableRoles(organization.role)

  const members = useInfiniteQuery({
    queryKey: ['members', organization.id],
    queryFn: ({ pageParam }) => listMembers(organization.id, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => cursorFrom(page.next),
  })
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['members', organization.id] }),
      // Changing your own membership changes what you can see.
      queryClient.invalidateQueries({ queryKey: ['organizations'] }),
    ])
  const updateRole = useMutation({
    mutationFn: ({ id, role }: { id: string; role: Role }) => changeRole(organization.id, id, role),
    onSettled: refresh,
  })
  const remove = useMutation({
    mutationFn: (member: Member) => removeMember(organization.id, member.id),
    onSuccess: () => setRemoving(null),
    onSettled: refresh,
  })
  const all = members.data?.pages.flatMap((page) => page.results) ?? []
  const isLeaving = removing?.user_id === userId

  return (
    <>
      <PageHeading title="Members">
        Admins manage members and repositories. Members run agents and approve changes. Viewers can only look.
      </PageHeading>

      {roles.length > 0 && <AddMemberForm organizationId={organization.id} roles={roles} onAdded={refresh} />}
      {updateRole.error && (
        <div className="mb-4">
          <Alert>The role was not changed. {errorMessage(updateRole.error)}</Alert>
        </div>
      )}

      {members.isPending && <p role="status" className="text-muted">Loading members</p>}
      {members.error && (
        <Alert>
          <p>Members could not be loaded. {errorMessage(members.error)}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void members.refetch()}>
            Try again
          </Button>
        </Alert>
      )}

      {all.length > 0 && (
        <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
          {all.map((member) => {
            const isSelf = member.user_id === userId
            const canEdit = roles.includes(member.role)
            return (
              <li key={member.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
                <div className="min-w-0 grow basis-52">
                  <p className="truncate font-medium">
                    {member.name}
                    {isSelf && <span className="font-normal text-muted"> (you)</span>}
                  </p>
                  <p className="truncate text-sm text-muted">{member.email}</p>
                </div>
                {canEdit ? (
                  <select
                    aria-label={`Role for ${member.name}`}
                    className={cn(inputStyles, 'w-28')}
                    value={member.role}
                    disabled={updateRole.isPending}
                    onChange={(event) => updateRole.mutate({ id: member.id, role: event.target.value as Role })}
                  >
                    {roles.map((role) => (
                      <option key={role} value={role}>
                        {ROLE_LABELS[role]}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="text-sm text-muted">{ROLE_LABELS[member.role]}</span>
                )}
                {(canEdit || isSelf) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-20"
                    aria-label={isSelf ? `Leave ${organization.name}` : `Remove ${member.name}`}
                    onClick={() => {
                      remove.reset()
                      setRemoving(member)
                    }}
                  >
                    {isSelf ? 'Leave' : 'Remove'}
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {members.hasNextPage && (
        <Button variant="outline" className="mt-4" isLoading={members.isFetchingNextPage} onClick={() => void members.fetchNextPage()}>
          Show more
        </Button>
      )}

      <Dialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={isLeaving ? `Leave ${organization.name}?` : `Remove ${removing?.name}?`}
        description={
          isLeaving
            ? 'You lose access right away. An admin can add you back.'
            : `They lose access to ${organization.name} right away. You can add them back later.`
        }
      >
        {remove.error && (
          <div className="mb-5">
            <Alert>{errorMessage(remove.error)}</Alert>
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setRemoving(null)}>
            Cancel
          </Button>
          <Button variant="danger" isLoading={remove.isPending} onClick={() => removing && remove.mutate(removing)}>
            {isLeaving ? 'Leave organization' : 'Remove member'}
          </Button>
        </div>
      </Dialog>
    </>
  )
}

const schema = z.object({
  email: z.email('Enter a valid email address.'),
  role: z.enum(['owner', 'admin', 'member', 'viewer']),
})

interface AddMemberFormProps {
  organizationId: string
  roles: Role[]
  onAdded: () => Promise<unknown>
}

function AddMemberForm({ organizationId, roles, onAdded }: AddMemberFormProps) {
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { email: '', role: 'member' as Role } })
  const add = useMutation({
    mutationFn: (values: { email: string; role: Role }) => addMember(organizationId, values),
    onSuccess: () => {
      form.reset()
      return onAdded()
    },
    onError: (error) => showApiErrors(form, error),
  })
  const { errors } = form.formState

  return (
    <form noValidate onSubmit={form.handleSubmit((values) => add.mutate(values))} className="mb-8 space-y-4">
      {errors.root && <Alert>{errors.root.message}</Alert>}
      <div className="flex flex-wrap items-start gap-3">
        <Field
          label="Teammate's email"
          type="email"
          autoComplete="off"
          className="min-w-0 grow basis-64"
          hint="They need a CodeWeave AI account first."
          error={errors.email?.message}
          {...form.register('email')}
        />
        <div>
          <label htmlFor="new-member-role" className="mb-1.5 block text-sm font-medium">
            Role
          </label>
          <select id="new-member-role" className={cn(inputStyles, 'w-28')} {...form.register('role')}>
            {roles.map((role) => (
              <option key={role} value={role}>
                {ROLE_LABELS[role]}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" className="mt-[1.625rem]" isLoading={add.isPending}>
          Add member
        </Button>
      </div>
    </form>
  )
}
