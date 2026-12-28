import type { FieldValues, Path, UseFormReturn } from 'react-hook-form'
import { ApiError } from '@/services/api'

export function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : 'Something went wrong. Try again.'
}

/** Shows API errors next to their fields, and anything else at the top of the form. */
export function showApiErrors<T extends FieldValues>(form: UseFormReturn<T>, error: unknown) {
  const fields = error instanceof ApiError ? Object.entries(error.fields) : []
  const unmatched: string[] = []
  for (const [name, messages] of fields) {
    const message = messages.join(' ')
    if (name in form.getValues()) form.setError(name as Path<T>, { message })
    else unmatched.push(message)
  }
  if (fields.length === 0) unmatched.push(errorMessage(error))
  if (unmatched.length > 0) form.setError('root', { message: unmatched.join(' ') })
}
