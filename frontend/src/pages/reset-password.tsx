import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router'
import { z } from 'zod'
import { Alert } from '@/components/ui/alert'
import { Button, ButtonLink } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { AuthHeading } from '@/layouts/auth-layout'
import { resetPassword } from '@/services/auth'
import { useSession } from '@/stores/session'
import { showApiErrors } from '@/utils/form-errors'

const schema = z.object({
  password: z.string().min(10, 'Use at least 10 characters.').max(128, 'Use 128 characters or fewer.'),
})

export function ResetPasswordPage() {
  const { hash, pathname } = useLocation()
  const navigate = useNavigate()
  const [link] = useState(() => {
    const values = new URLSearchParams(hash.slice(1))
    return { uid: values.get('uid') ?? '', token: values.get('token') ?? '' }
  })
  // The token should not stay in the address bar or browser history.
  useEffect(() => {
    if (hash) void navigate(pathname, { replace: true })
  }, [hash, navigate, pathname])

  const form = useForm({ resolver: zodResolver(schema), defaultValues: { password: '' } })
  const reset = useMutation({
    mutationFn: (values: { password: string }) => resetPassword({ ...link, ...values }),
    // The server has ended every session, including one open in this browser.
    onSuccess: () => useSession.getState().signedOut(),
    onError: (error) => showApiErrors(form, error),
  })
  const { errors } = form.formState

  if (reset.isSuccess) {
    return (
      <>
        <AuthHeading title="Password changed">You have been signed out everywhere. Sign in with your new password.</AuthHeading>
        <ButtonLink className="w-full">
          <Link to="/login">Sign in</Link>
        </ButtonLink>
      </>
    )
  }

  if (!link.uid || !link.token) {
    return (
      <>
        <AuthHeading title="This link is incomplete">Open the full link from your email, or ask for a new one.</AuthHeading>
        <ButtonLink className="w-full">
          <Link to="/forgot-password">Get a new link</Link>
        </ButtonLink>
      </>
    )
  }

  return (
    <>
      <AuthHeading title="Choose a new password" />
      <form noValidate onSubmit={form.handleSubmit((values) => reset.mutate(values))} className="space-y-5">
        {errors.root && <Alert>{errors.root.message}</Alert>}
        <Field
          label="New password"
          type="password"
          autoComplete="new-password"
          hint="At least 10 characters."
          error={errors.password?.message}
          {...form.register('password')}
        />
        <Button type="submit" className="w-full" isLoading={reset.isPending}>
          Change password
        </Button>
      </form>
    </>
  )
}
