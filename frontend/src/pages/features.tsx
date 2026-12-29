import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { ButtonLink } from '@/components/ui/button'
import { IconTile } from '@/components/ui/icon-tile'
import { useSession } from '@/stores/session'
import { STAGE_ORDER, STAGES } from '@/utils/stages'

const CONTROLS = [
  ['Approval covers one exact change', 'If a single line changes after you approve, CodeWeave asks again.'],
  ['Rework has a limit', 'Agents get three rounds to fix failing tests. Then they stop and show you what is wrong.'],
  ['Private code stays private', 'Repositories are closed to outside models until an admin allows it, one repository at a time.'],
  ['Every step is recorded', 'You can open any past run and see what each agent did, how long it took and how many tokens it used.'],
]

export function FeaturesPage() {
  const isSignedIn = useSession((state) => state.status === 'signed-in')
  const agents = STAGE_ORDER.filter((key) => key !== 'approval' && key !== 'pull_request')
  return (
    <div className="mx-auto max-w-7xl px-5 md:px-8">
      <header className="py-16 md:py-24">
        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight md:text-6xl">One job per agent. One decision for you.</h1>
        <p className="mt-5 max-w-2xl text-lg text-muted">
          CodeWeave splits software work the way a good team does, and keeps the final say with a person. This is the design we are building; the agents plan and write changes today, and testing, review and pull requests come next.
        </p>
      </header>
      <section className="border-t border-line py-16">
        <h2 className="text-3xl font-semibold tracking-tight">The team</h2>
        <ul className="mt-8 grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {agents.map((key) => {
            const { agent, duty, icon, tone, tools } = STAGES[key]
            return (
              <li key={key} className="bg-surface p-6">
                <IconTile icon={icon} tone={tone} size="lg" />
                <h3 className="mt-4 font-semibold">{agent}</h3>
                <p className="mt-1.5 text-muted">{duty}</p>
                <p className="mt-4 text-sm text-muted">Uses {tools.join(', ')}</p>
              </li>
            )
          })}
        </ul>
      </section>
      <section className="grid gap-8 border-t border-line py-16 lg:grid-cols-[1fr_1.6fr]">
        <h2 className="text-3xl font-semibold tracking-tight">You stay in control</h2>
        <dl className="divide-y divide-line">
          {CONTROLS.map(([title, text]) => (
            <div key={title} className="py-5 first:pt-0">
              <dt className="text-lg font-medium">{title}</dt>
              <dd className="mt-1 max-w-prose text-muted">{text}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="border-t border-line py-16 text-center">
        <h2 className="text-3xl font-semibold tracking-tight">Try it with your own repository</h2>
        <ButtonLink size="lg" className="mt-6">
          <Link to={isSignedIn ? '/app' : '/register'}>
            {isSignedIn ? 'Open your workspace' : 'Create an account'}
            <ArrowRight aria-hidden />
          </Link>
        </ButtonLink>
      </section>
    </div>
  )
}
