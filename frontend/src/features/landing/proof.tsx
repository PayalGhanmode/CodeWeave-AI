import { Check, CircleX, CornerDownRight, FileCode2, Lock } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

function Tile({ title, text, className, children }: { title: string; text: string; className?: string; children: ReactNode }) {
  return (
    <li className={cn('flex flex-col justify-between gap-8 overflow-hidden rounded-2xl border border-line bg-surface p-6 lit md:p-8', className)}>
      <div>
        <h3 className="text-xl font-semibold tracking-tight">{title}</h3>
        <p className="mt-2 max-w-md text-muted">{text}</p>
      </div>
      <div aria-hidden className="text-sm">
        {children}
      </div>
    </li>
  )
}

const CITATIONS = [
  ['accounts/views.py:18', 'Sign-in view to extend'],
  ['accounts/tests/test_login.py:7', 'Test style to follow'],
  ['config/settings.py:42', 'Where token lifetimes belong'],
]

/** Four promises, each shown with a piece of the product. */
export function Proof() {
  return (
    <ul className="grid gap-4 lg:grid-cols-12">
      <Tile className="lg:col-span-7" title="Failing tests go back, not forward" text="The Tester runs the change in an isolated container. When something breaks, the Developer gets the exact failure and tries again, up to three rounds.">
        <div className="space-y-2 font-mono text-xs">
          <p className="flex items-center gap-2.5 rounded-lg border border-failed/30 bg-failed/8 px-3 py-2.5">
            <CircleX className="size-4 shrink-0 text-failed" />
            test_expired_token_is_rejected
            <span className="ml-auto text-failed max-sm:hidden">500, expected 401</span>
          </p>
          <p className="flex items-center gap-2.5 px-3 text-waiting">
            <CornerDownRight className="size-4 shrink-0" />
            Back to Developer, round 2 of 3
          </p>
          <p className="flex items-center gap-2.5 rounded-lg border border-line bg-panel px-3 py-2.5">
            <Check className="size-4 shrink-0 text-passed" />
            test_expired_token_is_rejected
            <span className="ml-auto text-passed max-sm:hidden">passed</span>
          </p>
        </div>
      </Tile>
      <Tile className="lg:col-span-5" title="Every choice points to a line" text="Agents read your repository before they write, and show what they based a decision on.">
        <ul className="divide-y divide-line rounded-lg border border-line bg-panel">
          {CITATIONS.map(([path, note]) => (
            <li key={path} className="flex items-start gap-2.5 px-3 py-2.5">
              <FileCode2 className="mt-0.5 size-4 shrink-0 text-thread" />
              <span className="min-w-0">
                <span className="block truncate font-mono text-xs leading-5">{path}</span>
                <span className="block text-xs text-muted">{note}</span>
              </span>
            </li>
          ))}
        </ul>
      </Tile>
      <Tile className="lg:col-span-5" title="Private code stays private" text="Private repositories are closed to outside models until an admin opens them, one repository at a time.">
        <div className="flex items-center gap-3 rounded-lg border border-line bg-panel p-3.5">
          <Lock className="size-4 shrink-0 text-muted" />
          <span className="grow">
            <span className="block font-medium">acme/billing-service</span>
            <span className="block text-xs text-muted">Blocked from outside models</span>
          </span>
          <span className="flex h-5 w-9 items-center rounded-full border border-line-strong/60 bg-raised px-0.5">
            <span className="size-3.5 rounded-full bg-muted" />
          </span>
        </div>
      </Tile>
      <Tile className="lg:col-span-7" title="Your approval covers one exact change" text="You see the diff, the tests, the findings and the risk on one page. If a single line changes afterwards, CodeWeave asks again.">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-lg border border-waiting/35 bg-waiting/6 p-4">
          <span className="grow">
            <span className="block font-medium">Paginate order history</span>
            <span className="block text-xs text-muted">2 files, 4 of 4 tests pass, low risk</span>
          </span>
          <span className="font-mono text-xs">
            <span className="text-passed">+35</span> <span className="text-failed">-1</span>
          </span>
          <span className="rounded-lg bg-passed px-3 py-1.5 font-medium text-canvas">Approve changes</span>
        </div>
      </Tile>
    </ul>
  )
}
