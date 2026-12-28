import { Badge } from '@/components/ui/badge'
import { Select, Switch } from '@/components/ui/controls'
import { PageHeading } from '@/components/ui/panel'
import { QueryView } from '@/components/ui/states'
import { useAction, useAgents } from '@/hooks/use-workspace'
import { updateAgent } from '@/services/workspace'
import { CHAT_MODELS } from '@/utils/models'
import { STAGES } from '@/utils/stages'

const STEPS = [8, 12, 15, 20, 30].map((value) => ({ value: String(value), label: String(value) }))

export function AgentsPage() {
  const update = useAction(updateAgent, 'Agent updated')
  return (
    <>
      <PageHeading title="Agents" note="Each agent has one job. Changes apply to new workflows and save as you make them." />
      <QueryView query={useAgents()} rows={8}>
        {(agents) => (
          <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
            {agents.map(({ key, name, duty, enabled, required, model, maxSteps }) => {
              const Icon = STAGES[key as keyof typeof STAGES].icon
              return (
                <li key={key} className="flex flex-wrap items-center gap-x-5 gap-y-4 p-5">
                  <span className="grid size-10 shrink-0 place-content-center rounded-lg bg-violet/15 text-thread">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <div className="min-w-0 basis-60 grow">
                    <h2 className="font-medium">{name}</h2>
                    <p className="mt-0.5 text-sm text-muted">{duty}</p>
                  </div>
                  <Select label={`Model for ${name}`} isLabelHidden className="w-48" value={model} options={[{ value: 'default', label: 'Main model' }, ...CHAT_MODELS]} onChange={(event) => update.mutate({ key, model: event.target.value })} />
                  <div className="flex items-center gap-2 text-sm text-muted">
                    <span aria-hidden>Max steps</span>
                    <Select label={`Maximum steps for ${name}`} isLabelHidden className="w-18" value={String(maxSteps)} options={STEPS} onChange={(event) => update.mutate({ key, maxSteps: Number(event.target.value) })} />
                  </div>
                  <span className="flex w-20 justify-end">
                    {required ? <Badge>Required</Badge> : <Switch label={`Use ${name}`} checked={enabled} onCheckedChange={(isEnabled) => update.mutate({ key, enabled: isEnabled })} />}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </QueryView>
    </>
  )
}
