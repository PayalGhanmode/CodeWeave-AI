import { useId, type ComponentProps } from 'react'
import { cn } from '@/utils/cn'

export const inputStyles =
  'h-10 w-full rounded-md border border-line-strong/70 bg-canvas px-3 text-sm text-ink transition-colors placeholder:text-muted hover:border-line-strong aria-invalid:border-failed disabled:opacity-60'

interface FieldProps extends ComponentProps<'input'> {
  label: string
  hint?: string
  error?: string
}

export function Field({ label, hint, error, className, ...props }: FieldProps) {
  const id = useId()
  const note = error ?? hint
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        className={inputStyles}
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? `${id}-note` : undefined}
        {...props}
      />
      {note && (
        <p id={`${id}-note`} className={cn('mt-1.5 text-sm', error ? 'text-failed' : 'text-muted')}>
          {note}
        </p>
      )}
    </div>
  )
}
