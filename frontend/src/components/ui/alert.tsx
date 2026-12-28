import { CircleAlert, CircleCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

export function Alert({ tone = 'failed', children }: { tone?: 'failed' | 'passed'; children: ReactNode }) {
  const Icon = tone === 'failed' ? CircleAlert : CircleCheck
  return (
    <div
      role={tone === 'failed' ? 'alert' : 'status'}
      className={cn(
        'flex gap-2.5 rounded-md border px-3 py-2.5 text-sm',
        tone === 'failed' ? 'border-failed/40 bg-failed/8' : 'border-passed/40 bg-passed/8',
      )}
    >
      <Icon aria-hidden className={cn('mt-0.5 size-4 shrink-0', tone === 'failed' ? 'text-failed' : 'text-passed')} />
      <div>{children}</div>
    </div>
  )
}
