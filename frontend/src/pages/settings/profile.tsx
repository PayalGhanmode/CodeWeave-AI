import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { PageHeading } from '@/components/ui/panel'
import { updateProfile } from '@/services/auth'
import { useSession } from '@/stores/session'
import { showApiErrors } from '@/utils/form-errors'

const schema = z.object({ name: z.string().trim().min(1, 'Enter your name.').max(120, 'Use 120 characters or fewer.') })

export function ProfilePage() {
  const user = useSession((state) => state.user)
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { name: user?.name ?? '' } })
  const save = useMutation({
    mutationFn: updateProfile,
    onSuccess: (_, values) => form.reset(values),
    onError: (error) => showApiErrors(form, error),
  })
  const { errors, isDirty } = form.formState

  return (
    <>
      <PageHeading title="Profile" />
      <form noValidate onSubmit={form.handleSubmit((values) => save.mutate(values))} className="max-w-md space-y-5">
        {errors.root && <Alert>{errors.root.message}</Alert>}
        {save.isSuccess && !isDirty && <Alert tone="passed">Profile saved.</Alert>}
        <Field label="Name" autoComplete="name" error={errors.name?.message} {...form.register('name')} />
        <Field label="Email" value={user?.email ?? ''} disabled hint="Your email cannot be changed yet." />
        <Button type="submit" disabled={!isDirty} isLoading={save.isPending}>
          Save profile
        </Button>
      </form>
    </>
  )
}
