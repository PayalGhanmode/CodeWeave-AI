import { motion } from 'motion/react'
import type { ReactNode } from 'react'

/** A small ring that fills up. `value` is from 0 to 1. */
export function ProgressRing({ value, className = 'size-9', children }: { value: number; className?: string; children?: ReactNode }) {
  return (
    <span aria-hidden className={`relative grid shrink-0 place-content-center text-xs font-semibold tabular-nums ${className}`}>
      <svg viewBox="0 0 36 36" className="absolute inset-0 size-full -rotate-90" fill="none" strokeWidth="3">
        <circle cx="18" cy="18" r="15.5" stroke="var(--color-line)" />
        <motion.circle
          cx="18"
          cy="18"
          r="15.5"
          stroke="var(--color-violet)"
          strokeLinecap="round"
          opacity={value > 0 ? 1 : 0}
          initial={{ pathLength: 0 }}
          animate={{ pathLength: value }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
        />
      </svg>
      {children}
    </span>
  )
}
