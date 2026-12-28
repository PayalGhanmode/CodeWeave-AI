import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { Link, useLocation } from 'react-router'
import { z } from 'zod'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { AuthHeading } from '@/layouts/auth-layout'
import { register } from '@/services/auth'
import { showApiErrors } from '@/utils/form-errors'

const schema = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(80, 'Use 80 characters or fewer.'),
  email: z.email('Enter a valid email address.'),
  password: z.string().min(10, 'Use at least 10 characters.').max(128, 'Use 128 characters or fewer.'),
})

export function RegisterPage() {
  const { state } = useLocation()
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { name: '', email: '', password: '' } })
  const signUp = useMutation({ mutationFn: register, onError: (error) => showApiErrors(form, error) })
  const { errors } = form.formState

  return (
    <>
      <AuthHeading title="Create your account">You get your own workspace and can add teammates later.</AuthHeading>
      <form noValidate onSubmit={form.handleSubmit((values) => signUp.mutate(values))} className="space-y-5">
        {errors.root && <Alert>{errors.root.message}</Alert>}
        <Field label="Name" autoComplete="name" error={errors.name?.message} {...form.register('name')} />
        <Field label="Email" type="email" autoComplete="email" error={errors.email?.message} {...form.register('email')} />
        <Field
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 10 characters."
          error={errors.password?.message}
          {...form.register('password')}
        />
        <Button type="submit" className="w-full" isLoading={signUp.isPending}>
          Create account
        </Button>
      </form>
      <p className="mt-6 text-sm text-muted">
        Already have an account?{' '}
        <Link to="/login" state={state} className="text-thread underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </>
  )
}
