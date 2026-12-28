import { cva, type VariantProps } from 'class-variance-authority'
import { LoaderCircle } from 'lucide-react'
import { Slot } from 'radix-ui'
import type { ComponentProps } from 'react'
import { cn } from '@/utils/cn'

const styles = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-sm font-medium whitespace-nowrap transition duration-150 disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-action text-white shadow-sm shadow-violet/25 hover:brightness-115',
        outline: 'border border-line bg-surface text-ink hover:border-line-strong/60 hover:bg-raised',
        ghost: 'text-muted hover:bg-raised hover:text-ink',
        danger: 'border border-failed/50 bg-failed/10 text-failed hover:bg-failed/20',
        approve: 'bg-passed text-canvas hover:brightness-110',
      },
      size: { lg: 'h-11 px-5', md: 'h-10 px-4', sm: 'h-9 px-3', icon: 'size-10' },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
)

interface ButtonProps extends ComponentProps<'button'>, VariantProps<typeof styles> {
  isLoading?: boolean
}

export function Button({ className, variant, size, isLoading, disabled, children, type = 'button', ...props }: ButtonProps) {
  return (
    <button type={type} className={cn(styles({ variant, size }), className)} disabled={disabled || isLoading} {...props}>
      {isLoading && <LoaderCircle className="animate-spin" aria-hidden />}
      {children}
    </button>
  )
}

/** Gives a link the look of a button. */
export function ButtonLink({ className, variant, size, ...props }: ComponentProps<typeof Slot.Root> & VariantProps<typeof styles>) {
  return <Slot.Root className={cn(styles({ variant, size }), className)} {...props} />
}
