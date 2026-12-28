import { zodResolver } from '@hookform/resolvers/zod'
import { ChevronDown, Plus } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/controls'
import { Dialog } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { PageHeading } from '@/components/ui/panel'
import { QueryView } from '@/components/ui/states'
import { useAction, useMcpServers } from '@/hooks/use-workspace'
import { addMcpServer, removeMcpServer, setMcpEnabled } from '@/services/workspace'
import type { McpServer } from '@/types/workspace'
import { plural } from '@/utils/format'

export function McpPage() {
  const [isAdding, setIsAdding] = useState(false)
  return (
    <>
      <PageHeading title="MCP servers" note="The tools agents may use. Tools that change something on GitHub always wait for your approval.">
        <Button variant="outline" onClick={() => setIsAdding(true)}>
          <Plus aria-hidden />
          Add server
        </Button>
      </PageHeading>
      <QueryView query={useMcpServers()}>
        {(servers) => (
          <ul className="space-y-3">
            {servers.map((server) => (
              <ServerCard key={server.id} server={server} />
            ))}
          </ul>
        )}
      </QueryView>
      <Dialog open={isAdding} onOpenChange={setIsAdding} title="Add an MCP server" description="New servers start turned off, so you can check their tools before agents use them.">
        <AddServerForm onDone={() => setIsAdding(false)} />
      </Dialog>
    </>
  )
}

function ServerCard({ server }: { server: McpServer }) {
  const setEnabled = useAction(setMcpEnabled)
  const remove = useAction(removeMcpServer, `${server.name} removed`)
  return (
    <li className="rounded-xl border border-line bg-surface">
      <div className="flex items-start gap-4 p-5">
        <div className="min-w-0 grow">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-semibold">{server.name}</h2>
            <Badge>{server.builtIn ? 'Built in' : 'Added by you'}</Badge>
          </div>
          <p className="mt-1 text-sm text-muted">{server.description}</p>
          <p className="mt-1.5 font-mono text-xs text-muted [overflow-wrap:anywhere]">{server.endpoint}</p>
          {!server.builtIn && (
            <Button variant="danger" size="sm" className="mt-3" isLoading={remove.isPending} onClick={() => remove.mutate(server.id)}>
              Remove
            </Button>
          )}
        </div>
        <Switch label={`Use ${server.name}`} checked={server.enabled} onCheckedChange={(isEnabled) => setEnabled.mutate({ serverId: server.id, isEnabled })} />
      </div>
      {server.tools.length > 0 && (
        <details className="group border-t border-line">
          <summary className="flex cursor-pointer list-none items-center justify-between rounded-b-xl px-5 py-3 text-sm text-muted hover:text-ink">
            {plural(server.tools.length, 'tool')}
            <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <ul className="divide-y divide-line border-t border-line">
            {server.tools.map((tool) => (
              <li key={tool.name} className="flex items-center gap-4 px-5 py-3">
                <div className="min-w-0 grow">
                  <p className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs">{tool.name}</span>
                    {tool.needsApproval && <Badge tone="waiting">Needs approval</Badge>}
                  </p>
                  <p className="mt-0.5 text-sm text-muted">{tool.description}</p>
                </div>
                <Switch
                  label={`Use ${tool.name}`}
                  checked={server.enabled && tool.enabled}
                  disabled={!server.enabled}
                  onCheckedChange={(isEnabled) => setEnabled.mutate({ serverId: server.id, tool: tool.name, isEnabled })}
                />
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  )
}

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(60, 'Use 60 characters or fewer.'),
  endpoint: z.url({ protocol: /^https$/, error: 'Enter a full address that starts with https' }),
})

function AddServerForm({ onDone }: { onDone: () => void }) {
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { name: '', endpoint: '' } })
  const add = useAction(addMcpServer, 'Server added, turned off')
  const { errors } = form.formState
  return (
    <form noValidate className="space-y-5" onSubmit={form.handleSubmit((values) => add.mutate(values, { onSuccess: onDone }))}>
      <Field label="Name" error={errors.name?.message} {...form.register('name')} />
      <Field label="Address" type="url" placeholder="https://tools.example.com/mcp" error={errors.endpoint?.message} {...form.register('endpoint')} />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" isLoading={add.isPending}>
          Add server
        </Button>
      </div>
    </form>
  )
}
