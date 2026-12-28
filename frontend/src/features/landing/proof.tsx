import { ArrowRight, Braces, Check, FlaskConical, Undo2, UserCheck } from 'lucide-react'
import { motion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { Switch } from '@/components/ui/controls'
import { cn } from '@/utils/cn'
import { trackPointer } from '@/utils/track-pointer'

function Tile({ title, text, className, children }: { title: string; text: string; className?: string; children: ReactNode }) {
  return (
    <motion.li
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.5, ease: [0.2, 0.7, 0.2, 1] }}
      onPointerMove={trackPointer}
      className={cn('spotlight flex flex-col justify-between gap-10 overflow-hidden rounded-2xl border border-line bg-surface p-6 lit md:p-8', className)}
    >
      <div>
        <h3 className="text-xl font-semibold tracking-tight">{title}</h3>
        <p className="mt-2 max-w-md text-muted">{text}</p>
      </div>
      {children}
    </motion.li>
  )
}

const node = 'flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2.5 text-sm'

/** A file drawn as bars. The highlighted one is the line an agent refers to. */
const LINES = [62, 84, 40, 76, 55, 68]

/** Four promises, each shown as a small picture of the rule behind it. */
export function Proof() {
  const [isAllowed, setIsAllowed] = useState(false)
  return (
    <ul className="grid gap-4 lg:grid-cols-12">
      <Tile className="lg:col-span-7" title="Failing tests go back, not forward" text="The Tester runs the change in an isolated container. When something breaks, the Developer gets the exact failure and tries again, up to three rounds.">
        <div aria-hidden className="flex flex-wrap items-center gap-3">
          <span className={node}>
            <Braces className="size-4 text-thread" />
            Developer
          </span>
          <span className="grid gap-1.5 text-xs">
            <ArrowRight className="size-4 text-passed" />
            <Undo2 className="size-4 text-waiting" />
          </span>
          <span className={node}>
            <FlaskConical className="size-4 text-thread" />
            Tester
          </span>
          <ArrowRight className="size-4 text-muted" />
          <span className={cn(node, 'border-passed/40 text-passed')}>
            <Check className="size-4" />
            Only when tests pass
          </span>
        </div>
      </Tile>
      <Tile className="lg:col-span-5" title="Every choice points to a line" text="Agents read your repository before they write, and show what they based a decision on.">
        <div aria-hidden className="space-y-2.5 rounded-lg border border-line bg-panel p-4">
          {LINES.map((width, index) => (
            <motion.div
              key={width}
              initial={{ width: 0 }}
              whileInView={{ width: `${width}%` }}
              viewport={{ once: true }}
              transition={{ delay: 0.15 + index * 0.07, duration: 0.5 }}
              className={cn('h-2 rounded-full', index === 3 ? 'bg-violet' : 'bg-raised')}
            />
          ))}
        </div>
      </Tile>
      <Tile className="lg:col-span-5" title="You decide what AI may read" text="Every repository starts closed to outside models. An admin opens them, one at a time. Try the switch.">
        <div className="relative flex items-center justify-between gap-4 rounded-lg border border-line bg-panel p-4">
          <p aria-live="polite" className={cn('text-sm transition-colors', isAllowed ? 'text-passed' : 'text-muted')}>
            {isAllowed ? 'Agents can work on this code' : 'Closed to AI models'}
          </p>
          <Switch label="Try the access switch" checked={isAllowed} onCheckedChange={setIsAllowed} />
        </div>
      </Tile>
      <Tile className="lg:col-span-7" title="Your approval covers one exact change" text="You see the diff, the tests, the findings and the risk on one page. If a single line changes afterwards, CodeWeave asks again.">
        <div aria-hidden className="flex flex-wrap items-center gap-3 text-sm">
          {['Diff', 'Tests', 'Findings', 'Risk'].map((part) => (
            <span key={part} className={node}>
              {part}
            </span>
          ))}
          <ArrowRight className="size-4 text-muted" />
          <span className="flex items-center gap-2 rounded-lg bg-passed px-3 py-2.5 font-medium text-canvas">
            <UserCheck className="size-4" />
            You decide
          </span>
        </div>
      </Tile>
    </ul>
  )
}
