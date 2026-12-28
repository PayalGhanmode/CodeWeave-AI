import { useId } from 'react'
import { cn } from '@/utils/cn'

export function Logo({ className, isMark }: { className?: string; isMark?: boolean }) {
  const id = useId()
  return (
    <span className={cn('flex items-center gap-2.5 font-semibold tracking-tight', className)}>
      <svg viewBox="0 0 32 32" className="size-8 shrink-0" aria-hidden>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#a855f7" />
            <stop offset="1" stopColor="#4a6bff" />
          </linearGradient>
        </defs>
        <rect width="32" height="32" rx="9" fill={`url(#${id})`} />
        <g fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round">
          <path d="M6 11c6 0 6 10 13 10 4 0 4-5 7-5" />
          <path d="M6 21c3 0 4.600-2.400 6.200-5M15.500 12.400C16.500 11.500 17.600 11 19 11c4 0 4 5 7 5" />
        </g>
      </svg>
      <span className={isMark ? 'sr-only' : undefined}>CodeWeave AI</span>
    </span>
  )
}
