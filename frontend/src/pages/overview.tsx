import { Link } from 'react-router'
import { ButtonLink } from '@/components/ui/button'
import { useOrganizations } from '@/hooks/use-organizations'
import { PageHeading } from '@/layouts/app-layout'

export function OverviewPage() {
  const { current } = useOrganizations()
  if (!current) return <p role="status" className="text-muted">Loading your workspace</p>
  const canManage = current.role === 'owner' || current.role === 'admin'

  return (
    <>
      <PageHeading title={current.name}>
        Runs, approvals and failures that need you will appear here.
      </PageHeading>
      <section className="rounded-xl border border-dashed border-line-strong/60 px-6 py-12 text-center">
        <h2 className="text-lg font-medium">No repositories yet</h2>
        <p className="mx-auto mt-2 max-w-md text-muted">
          Connecting GitHub repositories is the next part of CodeWeave AI to be built. Until then, you can set up your team.
        </p>
        <ButtonLink variant="outline" className="mt-6">
          <Link to="/app/members">{canManage ? 'Add teammates' : 'See members'}</Link>
        </ButtonLink>
      </section>
    </>
  )
}
