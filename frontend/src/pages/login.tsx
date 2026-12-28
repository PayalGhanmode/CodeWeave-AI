import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { Link, useLocation } from 'react-router'
import { z } from 'zod'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { AuthHeading } from '@/layouts/auth-layout'
import { login } from '@/services/auth'
import { showApiErrors } from '@/utils/form-errors'

const schema = z.object({
  email: z.email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
})

export function LoginPage() {
  const { state } = useLocation()
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } })
  const signIn = useMutation({ mutationFn: login, onError: (error) => showApiErrors(form, error) })
  const { errors } = form.formState

  return (
    <>
      <AuthHeading title="Sign in" />
      <form noValidate onSubmit={form.handleSubmit((values) => signIn.mutate(values))} className="space-y-5">
        {errors.root && <Alert>{errors.root.message}</Alert>}
        <Field label="Email" type="email" autoComplete="email" error={errors.email?.message} {...form.register('email')} />
        <Field label="Password" type="password" autoComplete="current-password" error={errors.password?.message} {...form.register('password')} />
        <Button type="submit" className="w-full" isLoading={signIn.isPending}>
          Sign in
        </Button>
      </form>
      <div className="mt-6 flex flex-wrap justify-between gap-2 text-sm">
        <Link to="/forgot-password" className="text-muted underline-offset-4 hover:text-ink hover:underline">
          Forgot your password?
        </Link>
        <Link to="/register" state={state} className="text-thread underline-offset-4 hover:underline">
          Create an account
        </Link>
      </div>
    </>
  )
}
