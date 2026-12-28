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
        primary: 'bg-action text-white hover:brightness-112',
        outline: 'border border-line bg-surface text-ink lit hover:border-line-strong/50 hover:bg-raised',
        ghost: 'text-muted hover:bg-raised hover:text-ink',
        danger: 'border border-line bg-surface text-failed lit hover:border-failed/50 hover:bg-failed/10',
        approve: 'bg-passed text-canvas hover:brightness-110',
      },
      size: { lg: 'h-11 px-5', md: 'h-9 px-3.5 max-sm:h-10', sm: 'h-8 px-2.5 max-sm:h-9', icon: 'size-9 max-sm:size-10' },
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
