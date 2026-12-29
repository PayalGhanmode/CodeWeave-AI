import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { ButtonLink } from '@/components/ui/button'
import { StageExplorer } from '@/features/guide/stage-explorer'
import { Proof } from '@/features/landing/proof'
import { Ribbon } from '@/features/landing/ribbon'
import { useSession } from '@/stores/session'

const STACK = [
  ['Agents', 'LangGraph, LangChain, Gemini'],
  ['Tools', 'Model Context Protocol servers'],
  ['Code search', 'PostgreSQL, pgvector, BM25'],
  ['Application', 'Django REST Framework, Celery, Redis'],
  ['Interface', 'React, TypeScript, Tailwind CSS'],
]

export function LandingPage() {
  const isSignedIn = useSession((state) => state.status === 'signed-in')
  const start = isSignedIn ? '/app' : '/register'
  const startLabel = isSignedIn ? 'Open your workspace' : 'Start building'

  return (
    <>
      <section className="relative overflow-clip">
        <Ribbon className="pointer-events-none absolute -top-10 -right-[18rem] w-[60rem] opacity-30 sm:-right-40 lg:top-2 lg:-right-48 lg:w-[66rem] lg:opacity-100" />
        <div className="relative mx-auto max-w-7xl px-5 pt-16 pb-12 md:px-8 md:pt-24 md:pb-16">
          <h1 className="text-[2.6rem] leading-[1.04] font-semibold tracking-[-0.04em] md:text-[4.25rem]">
            <span className="block">Describe the change.</span> <span className="block">Approve the pull request.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted">
            CodeWeave AI gives your repository a team of agents that plan, write, test and review each change, then stop and wait for you.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink size="lg">
              <Link to={start}>
                {startLabel}
                <ArrowRight aria-hidden />
              </Link>
            </ButtonLink>
            <ButtonLink size="lg" variant="outline">
              <Link to="/features">Meet the agents</Link>
            </ButtonLink>
          </div>
          <div id="product" className="mt-14 scroll-mt-20 md:mt-20">
            <StageExplorer />
            <p className="mt-4 text-center text-sm text-muted">CodeWeave AI is in development. Today the agents plan and write a change for you to read; testing and pull requests come next.</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 md:px-8 md:py-24">
        <h2 className="max-w-2xl text-3xl font-semibold tracking-[-0.03em] md:text-5xl">Built so you can trust what it ships</h2>
        <p className="mt-4 mb-10 max-w-xl text-lg text-muted">Writing code is the easy part. The rest of the system exists to catch what is wrong with it.</p>
        <Proof />
      </section>

      <section id="stack" className="mx-auto grid max-w-7xl scroll-mt-16 gap-8 px-5 py-16 md:px-8 md:py-24 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <h2 className="text-3xl font-semibold tracking-[-0.03em] md:text-5xl">Open tools, no lock-in</h2>
          <p className="mt-4 max-w-md text-lg text-muted">Free tiers and open source first, with room to change model providers.</p>
        </div>
        <dl className="divide-y divide-line border-y border-line">
          {STACK.map(([layer, tools]) => (
            <div key={layer} className="grid gap-1 py-4 sm:grid-cols-[10rem_1fr]">
              <dt className="text-muted">{layer}</dt>
              <dd className="font-medium">{tools}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="relative overflow-clip border-t border-line">
        <Ribbon className="pointer-events-none absolute top-1/2 left-1/2 w-[76rem] -translate-1/2 opacity-30" />
        <div className="relative mx-auto max-w-7xl px-5 py-24 text-center md:py-36">
          <h2 className="text-4xl font-semibold tracking-[-0.035em] md:text-6xl">Give your agents their first task</h2>
          <ButtonLink size="lg" className="mt-9">
            <Link to={start}>
              {startLabel}
              <ArrowRight aria-hidden />
            </Link>
          </ButtonLink>
        </div>
      </section>
    </>
  )
}
