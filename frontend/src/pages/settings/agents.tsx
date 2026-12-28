import { Badge } from '@/components/ui/badge'
import { Select, Switch } from '@/components/ui/controls'
import { PageHeading } from '@/components/ui/panel'
import { QueryView } from '@/components/ui/states'
import { useAccess, useAction, useAgents } from '@/hooks/use-workspace'
import { updateAgent } from '@/services/workspace'
import { CHAT_MODELS } from '@/utils/models'
import { STAGES } from '@/utils/stages'

const STEPS = [8, 12, 15, 20, 30].map((value) => ({ value: String(value), label: String(value) }))

export function AgentsPage() {
  const { canManage } = useAccess()
  const update = useAction(updateAgent, 'Agent updated')
  return (
    <>
      <PageHeading title="Agents" note={canManage ? 'Each agent has one job. Changes apply to new tasks and save as you make them.' : 'Each agent has one job. Only owners and admins can change these settings.'} />
      <QueryView query={useAgents()} rows={8}>
        {(agents) => (
          <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
            {agents.map(({ key, isEnabled, isRequired, model, maxSteps }) => {
              const { agent: name, duty, icon: Icon } = STAGES[key]
              return (
                <li key={key} className="flex flex-wrap items-center gap-x-5 gap-y-4 p-5">
                  <span className="grid size-10 shrink-0 place-content-center rounded-lg bg-violet/15 text-thread">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <div className="min-w-0 basis-60 grow">
                    <h2 className="font-medium">{name}</h2>
                    <p className="mt-0.5 text-sm text-muted">{duty}</p>
                  </div>
                  <Select
                    label={`Model for ${name}`}
                    isLabelHidden
                    className="w-48"
                    disabled={!canManage}
                    value={model}
                    options={[{ value: '', label: 'Main model' }, ...CHAT_MODELS]}
                    onChange={(event) => update.mutate({ key, model: event.target.value })}
                  />
                  <div className="flex items-center gap-2 text-sm text-muted">
                    <span aria-hidden>Max steps</span>
                    <Select
                      label={`Maximum steps for ${name}`}
                      isLabelHidden
                      className="w-18"
                      disabled={!canManage}
                      value={String(maxSteps)}
                      options={STEPS}
                      onChange={(event) => update.mutate({ key, maxSteps: Number(event.target.value) })}
                    />
                  </div>
                  <span className="flex w-20 justify-end">
                    {isRequired ? <Badge>Required</Badge> : <Switch label={`Use ${name}`} disabled={!canManage} checked={isEnabled} onCheckedChange={(checked) => update.mutate({ key, isEnabled: checked })} />}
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
