import { motion } from 'motion/react'
import { Dialog } from 'radix-ui'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useUi } from '@/stores/ui'

const STEPS = [
  { target: 'menu', title: 'The menu', text: 'Every screen is in here, together with the workspace switcher.' },
  { target: 'repositories', title: 'Start with your code', text: 'Connect a GitHub repository here. You can browse its files, commits and branches.' },
  { target: 'new-task', title: 'Give the agents work', text: 'Describe a change in plain words, choose the repository, and the task joins the queue.' },
  { target: 'workflows', title: 'Follow every task', text: 'Each task has a page that shows its ten stages, from your request to the pull request.' },
  { target: 'approvals', title: 'You have the last word', text: 'Finished changes wait here. Nothing reaches GitHub before you approve it.' },
  { target: 'search', title: 'Get anywhere quickly', text: 'Press Ctrl K to jump to a page, a task or a repository.' },
  { target: 'workspace', title: 'Switch workspaces', text: 'Each organization keeps its own repositories, tasks and members.' },
  { target: 'notifications', title: 'Know what changed', text: 'When a teammate connects a repository or creates a task, you see it here.' },
]
const GAP = 6
const CARD = 320

const find = (target: string) => document.querySelector(`[data-tour="${target}"]`)

export function Tour() {
  const isOpen = useUi((state) => state.isTourOpen)
  return isOpen ? <TourSteps /> : null
}

function TourSteps() {
  const setOpen = useUi((state) => state.setTourOpen)
  // Phones and desktops show different controls, so steps without one are left out.
  const [steps] = useState(() => STEPS.filter(({ target }) => find(target)))
  const measure = (index: number) => ({ index, box: find(steps[index]?.target ?? '')?.getBoundingClientRect() })
  const [{ index, box }, setPlace] = useState(() => measure(0))

  useEffect(() => {
    const update = () => setPlace((place) => ({ ...place, box: find(steps[place.index]?.target ?? '')?.getBoundingClientRect() }))
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [steps])

  const step = steps[index]
  if (!step || !box) return null
  const fitsBeside = box.right + CARD + 40 < window.innerWidth
  const position = fitsBeside
    ? { left: box.right + 20, top: Math.min(Math.max(12, box.top - 8), window.innerHeight - 220) }
    : { left: Math.max(12, Math.min(box.left, window.innerWidth - CARD - 12)), top: box.bottom + 18 }
  const isLast = index === steps.length - 1

  return (
    <Dialog.Root open onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50" />
        <motion.div
          aria-hidden
          className="pointer-events-none fixed z-50 rounded-xl border border-violet shadow-[0_0_0_200vmax_rgb(5_5_8/0.78)]"
          initial={false}
          animate={{ left: box.left - GAP, top: box.top - GAP, width: box.width + 2 * GAP, height: box.height + 2 * GAP }}
          transition={{ type: 'spring', stiffness: 260, damping: 30 }}
        />
        <Dialog.Content
          style={{ ...position, width: CARD }}
          className="fixed z-50 max-w-[calc(100vw-1.5rem)] rounded-xl border border-line bg-surface p-5 shadow-2xl shadow-black/60 transition-[left,top] duration-300 outline-none"
        >
          <motion.div key={step.target} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
            <Dialog.Title className="font-semibold">{step.title}</Dialog.Title>
            <Dialog.Description className="mt-1.5 text-sm text-muted">{step.text}</Dialog.Description>
          </motion.div>
          <div className="mt-5 flex items-center gap-2">
            <p className="mr-auto text-xs text-muted tabular-nums">
              {index + 1} of {steps.length}
            </p>
            {index > 0 && (
              <Button variant="ghost" size="sm" onClick={() => setPlace(measure(index - 1))}>
                Back
              </Button>
            )}
            <Button size="sm" onClick={() => (isLast ? setOpen(false) : setPlace(measure(index + 1)))}>
              {isLast ? 'Finish' : 'Next'}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
