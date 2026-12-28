import { Link } from 'react-router'
import { Logo } from '@/components/logo'
import { ButtonLink } from '@/components/ui/button'
import { Weave } from '@/components/weave'
import { useSession } from '@/stores/session'

const AGENTS = [
  ['Requirement Analyst', 'Turns a request into acceptance criteria, and asks when something is unclear.'],
  ['Repository Analyst', 'Finds the code that matters and cites the file and line.'],
  ['Planner', 'Breaks the work into ordered tasks.'],
  ['Developer', 'Proposes changes that follow the conventions already in your code.'],
  ['Tester', 'Writes tests and runs them in an isolated container.'],
  ['Code Reviewer', 'Looks for bugs, weak error handling and missing coverage.'],
  ['Security', 'Combines scanners with review, and rates each finding.'],
  ['Documentation', 'Keeps docstrings and guides in step with the change.'],
]

const PRINCIPLES = [
  ['Nothing ships without you', 'Approval covers the exact diff you read. If a single line changes afterwards, it needs a new approval.'],
  ['Generated code stays contained', 'Tests run in throwaway containers without network access or secrets.'],
  ['Your code goes where you allow', 'Private repositories are blocked from outside models until an admin agrees, one repository at a time.'],
]

export function LandingPage() {
  const isSignedIn = useSession((state) => state.status === 'signed-in')
  const primary = isSignedIn ? { to: '/app', label: 'Open workspace' } : { to: '/register', label: 'Create an account' }

  return (
    <div className="mx-auto max-w-6xl px-5 md:px-8">
      <header className="flex items-center justify-between py-5">
        <Logo />
        {!isSignedIn && (
          <ButtonLink variant="ghost" className="-mr-4">
            <Link to="/login">Sign in</Link>
          </ButtonLink>
        )}
      </header>

      <main>
        <section className="pt-12 pb-8 md:pt-20">
          <h1 className="max-w-4xl text-4xl leading-[1.08] font-semibold tracking-tight md:text-6xl">
            From requirement to pull request, with you holding the last thread.
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-muted">
            CodeWeave AI is a team of specialized agents that reads your repository, plans a change, writes it, tests it
            and reviews it. Then it stops and waits for you.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
            <ButtonLink>
              <Link to={primary.to}>{primary.label}</Link>
            </ButtonLink>
            <p className="text-sm text-muted">In development. Accounts and teams work today; agents come next.</p>
          </div>
        </section>

        <section aria-label="How a run flows" className="pt-6 pb-14 md:pb-20">
          <Weave />
        </section>

        <section className="grid gap-8 border-t border-line py-16 md:grid-cols-[1fr_2fr] md:py-24">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Each agent answers for one thing</h2>
          <dl className="divide-y divide-line">
            {AGENTS.map(([name, duty]) => (
              <div key={name} className="grid gap-1 py-4 first:pt-0 sm:grid-cols-[12rem_1fr] sm:gap-6">
                <dt className="font-medium">{name}</dt>
                <dd className="text-muted">{duty}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="border-t border-line py-16 md:py-24">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Designed around your control</h2>
          <div className="mt-10 grid gap-10 md:grid-cols-3">
            {PRINCIPLES.map(([title, text]) => (
              <div key={title}>
                <h3 className="font-medium">{title}</h3>
                <p className="mt-2 text-muted">{text}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="flex flex-wrap justify-between gap-3 border-t border-line py-8 text-sm text-muted">
        <span>CodeWeave AI</span>
        <span>Built with Django, LangGraph, MCP and React</span>
      </footer>
    </div>
  )
}
