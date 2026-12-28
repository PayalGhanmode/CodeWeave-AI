import { cn } from '@/utils/cn'

const PATHS = [0, 1, 2, 3, 4, 5].map((index) => {
  const points: string[] = []
  for (let x = 0; x <= 1600; x += 8) {
    points.push(`${x},${(30 + 20 * Math.sin(x / 48 + (index * Math.PI) / 3)).toFixed(1)}`)
  }
  return `M${points.join('L')}`
})

/** A quiet, decorative length of the weave. */
export function Braid({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1600 60" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden className={cn('h-15 w-full', className)}>
      {PATHS.map((path, index) => (
        <path key={path} d={path} strokeWidth="1.5" className={index % 2 ? 'stroke-thread-end' : 'stroke-thread'} />
      ))}
    </svg>
  )
}
