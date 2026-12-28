import { ArrowLeft, ArrowRight, Pause, Play } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Weave } from '@/features/workflows/weave'
import type { StageStatus } from '@/types/workspace'
import { STAGE_ORDER, STAGES } from '@/utils/stages'
import { emptyStages } from '@/utils/workflow'

const SECONDS = 5

/** Explains how a task moves from agent to agent. It walks through on its own until someone takes over. */
export function StageExplorer() {
  const isStill = useReducedMotion()
  const [index, setIndex] = useState(0)
  const [wantsPlay, setWantsPlay] = useState(true)
  const isPlaying = wantsPlay && !isStill
  const selected = STAGE_ORDER[index] ?? 'requirements'
  const { agent, label, duty, icon: Icon, input, output } = STAGES[selected]

  useEffect(() => {
    if (!isPlaying) return
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % STAGE_ORDER.length), SECONDS * 1000)
    return () => window.clearInterval(timer)
  }, [isPlaying])

  const go = (next: number) => {
    setWantsPlay(false)
    setIndex((next + STAGE_ORDER.length) % STAGE_ORDER.length)
  }
  const statusAt = (position: number): StageStatus => (position < index ? 'completed' : position === index ? 'running' : 'waiting')
  const stages = emptyStages().map((stage, position) => ({ ...stage, status: statusAt(position) }))

  return (
    <div className="overflow-hidden rounded-2xl border border-line-strong/30 bg-surface shadow-2xl shadow-black/50 lit">
      <div className="px-1 pt-8 pb-7 sm:px-4">
        <Weave workflow={{ stages, round: 1 }} selected={selected} onSelect={(key) => go(STAGE_ORDER.indexOf(key))} />
      </div>
      <div className="h-px bg-line">
        {isPlaying && <motion.div key={index} className="h-px origin-left bg-violet" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: SECONDS, ease: 'linear' }} />}
      </div>
      <div className="grid min-h-72 content-between gap-6 p-5 sm:min-h-60 md:p-7">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={selected} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.18 }} className="grid gap-x-10 gap-y-6 md:grid-cols-[1.2fr_1fr_1fr]">
            <div className="flex items-start gap-4">
              <span className="grid size-11 shrink-0 place-content-center rounded-xl bg-violet/15 text-thread">
                <Icon className="size-5" aria-hidden />
              </span>
              <div>
                <h3 className="text-lg font-semibold tracking-tight">{selected === 'approval' ? 'Your approval' : `${agent} agent`}</h3>
                <p className="text-sm text-thread">{label}</p>
                <p className="mt-2 text-muted">{duty}</p>
              </div>
            </div>
            <div>
              <h4 className="text-sm text-muted">Starts with</h4>
              <p className="mt-1.5">{input}</p>
            </div>
            <div>
              <h4 className="text-sm text-muted">Hands on</h4>
              <p className="mt-1.5">{output}</p>
            </div>
          </motion.div>
        </AnimatePresence>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" aria-label="Previous stage" onClick={() => go(index - 1)}>
            <ArrowLeft aria-hidden />
          </Button>
          <Button variant="outline" size="icon" aria-label="Next stage" onClick={() => go(index + 1)}>
            <ArrowRight aria-hidden />
          </Button>
          {!isStill && (
            <Button variant="ghost" size="icon" aria-label={isPlaying ? 'Pause' : 'Play'} onClick={() => setWantsPlay(!isPlaying)}>
              {isPlaying ? <Pause aria-hidden /> : <Play aria-hidden />}
            </Button>
          )}
          <p className="ml-2 text-sm text-muted tabular-nums">
            Stage {index + 1} of {STAGE_ORDER.length}
          </p>
        </div>
      </div>
    </div>
  )
}
