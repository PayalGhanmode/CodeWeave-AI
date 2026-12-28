import { zodResolver } from '@hookform/resolvers/zod'
import { Plug, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/controls'
import { Dialog } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { PageHeading } from '@/components/ui/panel'
import { EmptyState, QueryView } from '@/components/ui/states'
import { useAccess, useAction, useMcpServers } from '@/hooks/use-workspace'
import { addMcpServer, removeMcpServer, setMcpEnabled } from '@/services/workspace'
import type { McpServer } from '@/types/workspace'

export function McpPage() {
  const { canManage } = useAccess()
  const [isAdding, setIsAdding] = useState(false)
  const addButton = canManage && (
    <Button variant="outline" onClick={() => setIsAdding(true)}>
      <Plus aria-hidden />
      Add server
    </Button>
  )
  return (
    <>
      <PageHeading title="MCP servers" note="Extra tools for your agents. CodeWeave saves the address now and connects to it once agents are running.">
        {addButton}
      </PageHeading>
      <QueryView query={useMcpServers()}>
        {(servers) =>
          servers.length > 0 ? (
            <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
              {servers.map((server) => (
                <ServerRow key={server.id} server={server} />
              ))}
            </ul>
          ) : (
            <EmptyState icon={Plug} title="No servers yet" text="An MCP server gives agents another tool, such as your issue tracker or your documentation." />
          )
        }
      </QueryView>
      <Dialog open={isAdding} onOpenChange={setIsAdding} title="Add an MCP server" description="New servers start turned off. Turn one on when agents may use it.">
        <AddServerForm onDone={() => setIsAdding(false)} />
      </Dialog>
    </>
  )
}

function ServerRow({ server }: { server: McpServer }) {
  const { canManage } = useAccess()
  const setEnabled = useAction(setMcpEnabled)
  const remove = useAction(removeMcpServer, `${server.name} removed`)
  return (
    <li className="flex items-center gap-4 p-5">
      <div className="min-w-0 grow">
        <h2 className="font-semibold">{server.name}</h2>
        <p className="mt-1 font-mono text-xs text-muted [overflow-wrap:anywhere]">{server.endpoint}</p>
      </div>
      {canManage && (
        <Button variant="ghost" size="icon" aria-label={`Remove ${server.name}`} isLoading={remove.isPending} onClick={() => remove.mutate(server.id)}>
          {!remove.isPending && <Trash2 aria-hidden />}
        </Button>
      )}
      <Switch label={`Use ${server.name}`} disabled={!canManage || setEnabled.isPending} checked={server.isEnabled} onCheckedChange={(isEnabled) => setEnabled.mutate({ id: server.id, isEnabled })} />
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
