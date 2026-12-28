import { motion, useReducedMotion } from 'motion/react'

const WIDTH = 1120
const CENTER = 170
const STRANDS = [0, 1, 2, 3, 4, 5]
const COLORS = ['#7c9cff', '#869cfe', '#919bfc', '#9b9bfb', '#a69af9', '#b09af8']
const APPROVAL_X = 930

const STAGES = [
  { x: 60, y: CENTER, label: 'Requirements', above: true },
  { x: 190, y: CENTER, label: 'Repository', above: false },
  { x: 320, y: CENTER, label: 'Plan', above: true },
  { x: 480, y: CENTER - 74, label: 'Developer', above: true },
  { x: 480, y: CENTER + 74, label: 'Developer', above: false },
  { x: 625, y: CENTER, label: 'Tests', above: true },
  { x: 780, y: CENTER - 74, label: 'Code review', above: true },
  { x: 780, y: CENTER + 74, label: 'Security', above: false },
  { x: APPROVAL_X, y: CENTER, label: 'You approve', above: true },
  { x: 1060, y: CENTER, label: 'Pull request', above: false },
]

/** 0 outside the range, 1 in the middle, with smooth shoulders. */
function bump(x: number, middle: number, halfWidth: number) {
  const distance = Math.min(1, Math.abs(x - middle) / halfWidth)
  return (1 + Math.cos(Math.PI * distance)) / 2
}

/** Strands braid together, part for parallel work, regroup, and meet at approval. */
function strandPath(index: number) {
  const points: string[] = []
  for (let x = 0; x <= WIDTH; x += 8) {
    const developers = bump(x, 480, 120)
    const reviewers = bump(x, 780, 120)
    const firstSplit = (index < 3 ? -1 : 1) * 74 * developers
    const secondSplit = (index % 2 === 0 ? -1 : 1) * 74 * reviewers
    const gathered = 1 - 0.92 * bump(x, APPROVAL_X, 90)
    const slack = 17 * gathered * (1 - 0.45 * Math.max(developers, reviewers))
    const y = CENTER + firstSplit + secondSplit + slack * Math.sin(x / 34 + (index * Math.PI) / 3)
    points.push(`${x},${y.toFixed(1)}`)
  }
  return `M${points.join('L')}`
}

const PATHS = STRANDS.map(strandPath)

export function Weave() {
  const isStill = useReducedMotion()
  return (
    <>
      <svg viewBox={`0 36 ${WIDTH} 270`} className="hidden w-full md:block" role="img" aria-labelledby="weave-title">
        <title id="weave-title">
          Work starts with requirements, repository analysis and a plan. It splits between developers, comes together for
          tests, splits again for code review and security, then waits for your approval before a pull request opens.
        </title>
        {PATHS.map((path, index) => (
          <motion.path
            key={path}
            d={path}
            fill="none"
            stroke={COLORS[index]}
            strokeWidth={1.75}
            strokeLinecap="round"
            initial={isStill ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 1.8, delay: index * 0.07, ease: [0.4, 0, 0.2, 1] }}
          />
        ))}
        {STAGES.map(({ x, y, label, above }, index) => {
          const isApproval = x === APPROVAL_X
          return (
            <motion.g
              key={`${label}-${y}`}
              initial={isStill ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.25, delay: 0.25 + (x / WIDTH) * 1.4 }}
              data-stage={index}
            >
              <circle
                cx={x}
                cy={y}
                r={isApproval ? 9 : 5}
                strokeWidth={2}
                className={isApproval ? 'fill-canvas stroke-waiting' : 'fill-canvas stroke-ink'}
              />
              <text
                x={x}
                y={above ? y - 34 : y + 46}
                textAnchor="middle"
                className={isApproval ? 'fill-waiting text-[15px] font-medium' : 'fill-ink text-[15px]'}
              >
                {label}
              </text>
            </motion.g>
          )
        })}
      </svg>

      <ol className="border-l-2 border-thread/60 md:hidden">
        {[
          'Requirements',
          'Repository analysis',
          'Plan',
          'Developers, in parallel',
          'Tests',
          'Code review and security, in parallel',
          'You approve',
          'Pull request',
        ].map((label) => (
          <li key={label} className="relative py-2 pl-5">
            <span
              aria-hidden
              className={`absolute top-1/2 -left-[7px] size-3 -translate-y-1/2 rounded-full border-2 bg-canvas ${
                label === 'You approve' ? 'border-waiting' : 'border-thread'
              }`}
            />
            {label}
          </li>
        ))}
      </ol>
    </>
  )
}
