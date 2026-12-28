import { ArrowRight, FolderSearch, GitPullRequest, Network, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router'
import { ButtonLink } from '@/components/ui/button'
import { LiveDemo } from '@/features/landing/demo'
import { Ribbon } from '@/features/landing/ribbon'
import { useSession } from '@/stores/session'

const HIGHLIGHTS = [
  { icon: Network, title: 'A team, not a chatbot', text: 'Ten stages, each with one job and a clear result.' },
  { icon: FolderSearch, title: 'Reads your code first', text: 'Agents cite the file and line behind each decision.' },
  { icon: ShieldCheck, title: 'Tests in isolation', text: 'Generated code runs in containers without secrets.' },
  { icon: GitPullRequest, title: 'Ends in a pull request', text: 'Your team reviews and merges as usual.' },
]

const STACK = [
  ['Interface', 'React, TypeScript, Tailwind CSS'],
  ['Application', 'Django, REST Framework, Celery, Redis'],
  ['Agents', 'LangGraph, LangChain, Gemini'],
  ['Tools', 'Model Context Protocol servers'],
  ['Code search', 'PostgreSQL, pgvector, BM25'],
]

export function LandingPage() {
  const isSignedIn = useSession((state) => state.status === 'signed-in')
  const start = isSignedIn ? '/app' : '/register'

  return (
    <>
      <section className="mx-auto max-w-7xl overflow-x-clip px-5 pt-12 pb-16 md:px-8 md:pt-16">
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
          <div>
            <h1 className="text-5xl leading-[1.04] font-semibold tracking-tight md:text-7xl">
              Code<span className="text-brand">Weave AI</span>
            </h1>
            <p className="mt-5 text-2xl font-medium text-balance">Intelligent agents. Collaborative engineering.</p>
            <p className="mt-3 max-w-lg text-lg text-muted">
              Describe a change. A team of AI agents plans it, writes it, tests it and reviews it, then waits for you to approve the pull request.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink size="lg">
                <Link to={start}>
                  {isSignedIn ? 'Open your workspace' : 'Start building'}
                  <ArrowRight aria-hidden />
                </Link>
              </ButtonLink>
              <ButtonLink size="lg" variant="outline">
                <a href="#product">Watch a run</a>
              </ButtonLink>
            </div>
            <p className="mt-5 text-sm text-muted">In development. You can explore everything with sample data today.</p>
          </div>
          <Ribbon />
        </div>
        <ul className="mt-12 grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="bg-surface p-5">
              <Icon className="size-5 text-thread" aria-hidden />
              <h2 className="mt-3 font-semibold">{title}</h2>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="product" className="scroll-mt-16 border-t border-line py-16 md:py-24">
        <div className="mx-auto max-w-7xl px-5 md:px-8">
          <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">Watch agents build a feature</h2>
          <p className="mt-3 mb-8 max-w-2xl text-lg text-muted">
            This is the real workspace playing a simulated run. The first tests fail, the work goes back to the Developer agent, and nothing is published until you approve it.
          </p>
          <LiveDemo />
        </div>
      </section>

      <section id="stack" className="scroll-mt-16 border-t border-line py-16 md:py-24">
        <div className="mx-auto grid max-w-7xl gap-8 px-5 md:px-8 lg:grid-cols-[1fr_1.6fr]">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">Built on open tools</h2>
            <p className="mt-3 text-lg text-muted">Free tiers and open source first, with room to change model providers.</p>
          </div>
          <dl className="divide-y divide-line border-y border-line">
            {STACK.map(([layer, tools]) => (
              <div key={layer} className="grid gap-1 py-4 sm:grid-cols-[10rem_1fr]">
                <dt className="text-muted">{layer}</dt>
                <dd className="font-medium">{tools}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="border-t border-line bg-[radial-gradient(ellipse_at_bottom,rgb(109_63_232/0.28),transparent_65%)] px-5 py-20 text-center md:py-28">
        <h2 className="text-3xl font-semibold tracking-tight md:text-5xl">Give your agents their first task</h2>
        <p className="mx-auto mt-4 max-w-xl text-lg text-muted">Create an account and explore a full workspace with sample repositories and runs.</p>
        <ButtonLink size="lg" className="mt-8">
          <Link to={start}>
            {isSignedIn ? 'Open your workspace' : 'Create an account'}
            <ArrowRight aria-hidden />
          </Link>
        </ButtonLink>
      </section>
    </>
  )
}
