import { cn } from '@/utils/cn'

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 font-semibold tracking-tight', className)}>
      <svg viewBox="0 0 24 24" fill="none" strokeWidth="2.2" strokeLinecap="round" className="size-6" aria-hidden>
        <path d="M2 7c6 0 6 10 12 10 4 0 5-5 8-5" className="stroke-thread" />
        <path d="M2 17c6 0 6-10 12-10 4 0 5 5 8 5" className="stroke-thread-end" />
      </svg>
      CodeWeave AI
    </span>
  )
}
