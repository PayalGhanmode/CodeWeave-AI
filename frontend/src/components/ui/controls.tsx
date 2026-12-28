import { motion } from 'motion/react'
import { Switch as SwitchPrimitive } from 'radix-ui'
import { useId, type ComponentProps, type ReactNode } from 'react'
import { inputStyles } from '@/components/ui/field'
import { cn } from '@/utils/cn'

interface SelectProps extends ComponentProps<'select'> {
  label: string
  options: { value: string; label: string }[]
  isLabelHidden?: boolean
  hint?: string
}

export function Select({ label, options, isLabelHidden, hint, className, ...props }: SelectProps) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className={isLabelHidden ? 'sr-only' : 'mb-1.5 block text-sm font-medium'}>
        {label}
      </label>
      <select id={id} className={inputStyles} aria-describedby={hint ? `${id}-hint` : undefined} {...props}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  )
}

export function Switch({ label, ...props }: { label: string } & ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      aria-label={label}
      className="h-6 w-10 shrink-0 rounded-full border border-line-strong/60 bg-raised transition-colors disabled:opacity-50 data-[state=checked]:border-violet data-[state=checked]:bg-violet-deep"
      {...props}
    >
      <SwitchPrimitive.Thumb className="block size-4 translate-x-1 rounded-full bg-ink transition-transform data-[state=checked]:translate-x-[1.1rem]" />
    </SwitchPrimitive.Root>
  )
}

interface FilterProps<T extends string> {
  label: string
  value: T
  options: { value: T; label: ReactNode }[]
  onChange: (value: T) => void
}

/** A row of mutually exclusive filters. */
export function FilterBar<T extends string>({ label, value, options, onChange }: FilterProps<T>) {
  const pillId = useId()
  return (
    <div role="group" aria-label={label} className="flex w-fit max-w-full gap-0.5 overflow-x-auto overflow-y-hidden rounded-lg border border-line bg-surface p-0.5 lit">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn(
            'relative h-7.5 shrink-0 rounded-md px-2.5 text-sm whitespace-nowrap transition-colors max-sm:h-9',
            option.value === value ? 'font-medium text-ink' : 'text-muted hover:text-ink',
          )}
        >
          {option.value === value && <motion.span layoutId={pillId} aria-hidden className="absolute inset-0 rounded-md bg-raised" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
          <span className="relative">{option.label}</span>
        </button>
      ))}
    </div>
  )
}

export function Progress({ value, label }: { value: number; label: string }) {
  const percent = Math.round(value * 100)
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-1 overflow-hidden rounded-full bg-raised">
      <div className="h-full rounded-full bg-violet transition-[width] duration-500" style={{ width: `${percent}%` }} />
    </div>
  )
}
