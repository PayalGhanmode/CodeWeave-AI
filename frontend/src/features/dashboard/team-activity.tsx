import { Cpu, FolderGit2, Plug, UsersRound, ListChecks, type LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { Link } from 'react-router'
import { IconTile } from '@/components/ui/icon-tile'
import { useNow } from '@/hooks/use-now'
import type { Activity, StageKey } from '@/types/workspace'
import { formatAgo } from '@/utils/format'
import { STAGES } from '@/utils/stages'
import { TONES, type Tone } from '@/utils/tones'

const PHRASES: Record<string, (name: string) => string> = {
  'organization.created': () => 'created this organization',
  'organization.member_added': (name) => `added ${name}`,
  'organization.member_role_changed': (name) => `changed the role of ${name}`,
  'organization.member_removed': (name) => `removed ${name}`,
  'repository.connected': (name) => `connected ${name}`,
  'repository.disconnected': (name) => `disconnected ${name}`,
  'repository.models_allowed': (name) => `opened ${name} to AI models`,
  'repository.models_blocked': (name) => `closed ${name} to AI models`,
  'workflow.created': (name) => `created “${name}”`,
  'workflow.approved': (name) => `approved “${name}”`,
  'workflow.rejected': (name) => `rejected “${name}”`,
  'workflow.changes_requested': (name) => `asked for changes to “${name}”`,
  'workflow.deleted': (name) => `deleted “${name}”`,
  'workflow.cancelled': (name) => `cancelled “${name}”`,
  'plan.created': (name) => `added the project “${name}”`,
  'plan.started': (name) => `started the project “${name}”`,
  'plan.deleted': (name) => `deleted the plan “${name}”`,
  'settings.models_changed': () => 'changed the model settings',
  'settings.agent_changed': (name) => `changed the ${STAGES[name as StageKey]?.agent ?? name} agent`,
  'mcp_server.added': (name) => `added the MCP server ${name}`,
  'mcp_server.enabled': (name) => `turned on the MCP server ${name}`,
  'mcp_server.disabled': (name) => `turned off the MCP server ${name}`,
  'mcp_server.removed': (name) => `removed the MCP server ${name}`,
}
const ICONS: Record<string, LucideIcon> = { organization: UsersRound, repository: FolderGit2, workflow: ListChecks, settings: Cpu, mcp_server: Plug }
const COLORS: Record<string, Tone> = { organization: TONES.green, repository: TONES.cyan, workflow: TONES.orange, settings: TONES.pink, mcp_server: TONES.blue }

function describe({ action, actor, name }: Activity) {
  if (action === 'organization.member_removed' && name === actor) return 'left the organization'
  return PHRASES[action]?.(name) ?? 'made a change'
}

function linkFor({ action, targetId }: Activity) {
  if (action === 'workflow.deleted') return '/app/workflows'
  if (action.startsWith('workflow.')) return `/app/workflows/${targetId}`
  if (action.startsWith('plan.')) return action === 'plan.deleted' ? '/app/plans' : `/app/plans/${targetId}`
  if (action.startsWith('repository.') && action !== 'repository.disconnected') return `/app/repositories/${targetId}`
  if (action.startsWith('organization.')) return '/app/settings/members'
  if (action.startsWith('mcp_server.')) return '/app/settings/mcp'
  return action === 'settings.agent_changed' ? '/app/settings/agents' : action.startsWith('settings.') ? '/app/settings/models' : '/app/repositories'
}

/** What people did in this organization, newest first. New entries slide in. */
export function TeamActivity({ entries }: { entries: Activity[] }) {
  const now = useNow()
  return (
    <ol className="space-y-1">
      {entries.map((entry) => {
        const kind = entry.action.split('.')[0] ?? ''
        return (
          <motion.li key={entry.id} layout initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}>
            <Link to={linkFor(entry)} className="flex gap-3 rounded-lg p-2 text-sm transition-colors hover:bg-raised/60">
              <IconTile icon={ICONS[kind] ?? ListChecks} tone={COLORS[kind] ?? TONES.violet} size="sm" />
              <span className="min-w-0 [overflow-wrap:anywhere]">
                <span className="font-medium">{entry.actor}</span> <span className="text-muted">{describe(entry)}</span>
                <span className="block text-xs text-muted">{formatAgo(entry.at, now)}</span>
              </span>
            </Link>
          </motion.li>
        )
      })}
    </ol>
  )
}
