import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/controls'
import { PageHeading, Panel, PanelHeader } from '@/components/ui/panel'
import { QueryView } from '@/components/ui/states'
import { useAction, useLlmConfig } from '@/hooks/use-workspace'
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
  const [values, setValues] = useState(config)
  const save = useAction(updateLlmConfig, 'Model settings saved')
  const isChanged = JSON.stringify(values) !== JSON.stringify(config)
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault()
        save.mutate(values)
      }}
    >
      <Panel className="space-y-5">
        <Select
          label="Main model"
          hint="Used by every agent unless you choose another one for it."
          options={CHAT_MODELS}
          value={values.primary}
          onChange={(event) => setValues({ ...values, primary: event.target.value, fallback: values.fallback === event.target.value ? '' : values.fallback })}
        />
        <Select
          label="Fallback model"
          hint="Takes over when the main model is out of quota or not responding."
          options={[...CHAT_MODELS.filter(({ value }) => value !== values.primary), { value: '', label: 'None, wait instead' }]}
          value={values.fallback}
          onChange={(event) => setValues({ ...values, fallback: event.target.value })}
        />
        <Select label="Token budget per workflow" hint="Agents stop and ask you when they reach it." options={BUDGETS} value={String(values.tokenBudget)} onChange={(event) => setValues({ ...values, tokenBudget: Number(event.target.value) })} />
        <Button type="submit" disabled={!isChanged} isLoading={save.isPending}>
          Save model settings
        </Button>
      </Panel>
      <Panel>
        <PanelHeader title="API key" />
        <p className="max-w-prose text-muted">
          Keys are never entered or shown in the browser yet. Your Gemini key will go in the server&apos;s <code className="font-mono text-sm text-ink">.env</code> file when agents are connected. OpenAI and Claude can be added later.
        </p>
      </Panel>
      <Panel>
        <PanelHeader title="Code search" />
        <p className="max-w-prose text-muted">
          Search uses <span className="font-mono text-sm text-ink">{config.embedding}</span>. Changing it means indexing every repository again, so it is fixed for now.
        </p>
      </Panel>
    </form>
  )
}
