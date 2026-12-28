import { Braces, GitPullRequest, ShieldCheck } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'

type Point = [x: number, y: number]

const SPINE: Point[] = [
  [-60, 392], [60, 372], [180, 300], [280, 170], [385, 96], [490, 150], [585, 262], [690, 332],
  [790, 268], [796, 158], [700, 96], [585, 158], [470, 268], [330, 358], [150, 402], [-60, 420],
]
const STRANDS = 38
const STEPS = 14

/** Catmull-Rom interpolation: a smooth curve through every point. */
function interpolate(a: number, b: number, c: number, d: number, t: number) {
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)
}

const CURVE: Point[] = SPINE.slice(0, -1).flatMap((start, index) => {
  const before = SPINE[index - 1] ?? start
  const end = SPINE[index + 1] ?? start
  const after = SPINE[index + 2] ?? end
  return Array.from({ length: STEPS }, (_, step): Point => {
    const t = step / STEPS
    return [interpolate(before[0], start[0], end[0], after[0], t), interpolate(before[1], start[1], end[1], after[1], t)]
  })
})

/** Each strand keeps its place across the ribbon, and the ribbon twists as it travels. */
const PATHS = Array.from({ length: STRANDS }, (_, strand) => {
  const across = (strand / (STRANDS - 1)) * 2 - 1
  const points = CURVE.map(([x, y], index) => {
    const [nextX, nextY] = CURVE[index + 1] ?? [x + 1, y]
    const length = Math.hypot(nextX - x, nextY - y) || 1
    const width = 44 * Math.cos(index / 23) + 10
    return `${(x - ((nextY - y) / length) * across * width).toFixed(1)},${(y + ((nextX - x) / length) * across * width).toFixed(1)}`
  })
  return `M${points.join('L')}`
})

const TILES = [
  { icon: GitPullRequest, className: 'top-[2%] left-[34%]' },
  { icon: Braces, className: 'top-[4%] right-[10%]' },
  { icon: ShieldCheck, className: 'right-[24%] bottom-[2%]' },
]

/** The signature image: separate threads of work woven into one. */
export function Ribbon() {
  const isStill = useReducedMotion()
  return (
    <div aria-hidden className="relative">
      <svg viewBox="-40 20 900 430" className="w-full" fill="none">
        <defs>
          <linearGradient id="ribbon" gradientUnits="userSpaceOnUse" x1="120" y1="380" x2="820" y2="140">
            <stop stopColor="#4338ca" stopOpacity="0" />
            <stop offset="0.22" stopColor="#8b5cf6" />
            <stop offset="0.45" stopColor="#c26bff" />
            <stop offset="0.7" stopColor="#5b6cff" />
            <stop offset="1" stopColor="#38a4ff" />
          </linearGradient>
        </defs>
        {PATHS.map((path, index) => (
          <motion.path
            key={path}
            d={path}
            stroke="url(#ribbon)"
            strokeWidth={1.5}
            opacity={0.6 + 0.7 * Math.abs(index / (STRANDS - 1) - 0.5)}
            initial={isStill ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 1.7, delay: index * 0.012, ease: [0.3, 0, 0.2, 1] }}
          />
        ))}
      </svg>
      {TILES.map(({ icon: Icon, className }, index) => (
        <motion.span
          key={className}
          className={`absolute grid size-12 place-content-center rounded-xl border border-line bg-surface/80 text-thread backdrop-blur-sm sm:size-14 ${className}`}
          initial={isStill ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 1 + index * 0.12 }}
        >
          <Icon className="size-5 sm:size-6" />
        </motion.span>
      ))}
    </div>
  )
}
