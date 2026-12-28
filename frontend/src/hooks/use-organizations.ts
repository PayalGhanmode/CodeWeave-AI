import { useQuery } from '@tanstack/react-query'
import { listOrganizations } from '@/services/organizations'
import { useWorkspace } from '@/stores/workspace'

export function useOrganizations() {
  const query = useQuery({ queryKey: ['organizations'], queryFn: listOrganizations })
  const selectedId = useWorkspace((state) => state.organizationId)
  // The remembered choice may belong to another account or an organization the user left.
  const current = query.data?.find(({ id }) => id === selectedId) ?? query.data?.[0]
  return { ...query, current }
}
