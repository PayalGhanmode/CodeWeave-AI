import { cva, type VariantProps } from 'class-variance-authority'
import { LoaderCircle } from 'lucide-react'
import { Slot } from 'radix-ui'
import type { ComponentProps } from 'react'
import { cn } from '@/utils/cn'

const styles = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors duration-150 disabled:opacity-60 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-thread text-canvas hover:bg-[#95afff]',
        outline: 'border border-line bg-surface text-ink hover:bg-raised',
        ghost: 'text-muted hover:bg-raised hover:text-ink',
        danger: 'bg-failed text-canvas hover:bg-[#f8a3a3]',
      },
      size: { md: 'h-10 px-4', sm: 'h-9 px-3', icon: 'size-10' },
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
