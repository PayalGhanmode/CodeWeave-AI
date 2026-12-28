import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { z } from 'zod'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { AuthHeading } from '@/layouts/auth-layout'
import { requestPasswordReset } from '@/services/auth'
import { showApiErrors } from '@/utils/form-errors'

const schema = z.object({ email: z.email('Enter a valid email address.') })

export function ForgotPasswordPage() {
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { email: '' } })
  const request = useMutation({ mutationFn: requestPasswordReset, onError: (error) => showApiErrors(form, error) })
  const { errors } = form.formState

  return (
    <>
      <AuthHeading title="Reset your password">We will email you a link that works for one hour.</AuthHeading>
      {request.isSuccess ? (
        <Alert tone="passed">If {request.variables.email} has an account, a reset link is on its way.</Alert>
      ) : (
        <form noValidate onSubmit={form.handleSubmit((values) => request.mutate(values))} className="space-y-5">
          {errors.root && <Alert>{errors.root.message}</Alert>}
          <Field label="Email" type="email" autoComplete="email" error={errors.email?.message} {...form.register('email')} />
          <Button type="submit" className="w-full" isLoading={request.isPending}>
            Send reset link
          </Button>
        </form>
      )}
      <Link to="/login" className="mt-6 inline-block text-sm text-thread underline-offset-4 hover:underline">
        Back to sign in
      </Link>
    </>
  )
}
