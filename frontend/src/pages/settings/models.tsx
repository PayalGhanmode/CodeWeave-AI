import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/controls'
import { PageHeading, Panel, PanelHeader } from '@/components/ui/panel'
import { QueryView } from '@/components/ui/states'
import { useAccess, useAction, useLlmConfig } from '@/hooks/use-workspace'
import { updateLlmConfig } from '@/services/workspace'
import type { LlmConfig } from '@/types/workspace'
import { CHAT_MODELS } from '@/utils/models'

const BUDGETS = [250_000, 500_000, 1_000_000].map((value) => ({ value: String(value), label: `${value.toLocaleString('en')} tokens` }))

export function ModelsPage() {
  return (
    <>
      <PageHeading title="AI models" note="The models agents use, and what happens when one is unavailable." />
      <QueryView query={useLlmConfig()}>{(config) => <ModelsForm key={JSON.stringify(config)} config={config} />}</QueryView>
    </>
  )
}

function ModelsForm({ config }: { config: LlmConfig }) {
  const { canManage } = useAccess()
  const [values, setValues] = useState(config)
  const save = useAction(updateLlmConfig, 'Model settings saved')
  const isChanged = JSON.stringify(values) !== JSON.stringify(config)
  return (
    <div className="space-y-4">
      <Panel>
        <form
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault()
            save.mutate(values)
          }}
        >
          <Select
            label="Main model"
            hint="Used by every agent unless you choose another one for it."
            disabled={!canManage}
            options={CHAT_MODELS}
            value={values.primary}
            onChange={(event) => setValues({ ...values, primary: event.target.value, fallback: values.fallback === event.target.value ? '' : values.fallback })}
          />
          <Select
            label="Fallback model"
            hint="Takes over when the main model is out of quota or not responding."
            disabled={!canManage}
            options={[...CHAT_MODELS.filter(({ value }) => value !== values.primary), { value: '', label: 'None, wait instead' }]}
            value={values.fallback}
            onChange={(event) => setValues({ ...values, fallback: event.target.value })}
          />
          <Select
            label="Token budget per task"
            hint="Agents stop and ask you when they reach it."
            disabled={!canManage}
            options={BUDGETS}
            value={String(values.tokenBudget)}
            onChange={(event) => setValues({ ...values, tokenBudget: Number(event.target.value) })}
          />
          {canManage ? (
            <Button type="submit" disabled={!isChanged} isLoading={save.isPending}>
              Save model settings
            </Button>
          ) : (
            <p className="text-sm text-muted">Only owners and admins can change these settings.</p>
          )}
        </form>
      </Panel>
      <Panel>
        <PanelHeader title="Gemini API key">
          <Badge tone={config.hasApiKey ? 'passed' : 'waiting'}>{config.hasApiKey ? 'Set on the server' : 'Not set'}</Badge>
        </PanelHeader>
        <p className="max-w-prose text-sm text-muted">
          {config.hasApiKey ? (
            'The key stays on the server and is never sent to the browser.'
          ) : (
            <>
              Add <code className="font-mono text-ink">GEMINI_API_KEY</code> to the server&apos;s <code className="font-mono text-ink">.env</code> file and restart it. Keys are never entered in the browser.
            </>
          )}
        </p>
      </Panel>
    </div>
  )
}
