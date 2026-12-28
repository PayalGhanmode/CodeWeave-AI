import { api } from '@/services/api'
import type { Member, Organization, Page, Role } from '@/types/api'

export function cursorFrom(next: string | null) {
  return next ? new URL(next, window.location.origin).searchParams.get('cursor') : null
}

function withCursor(path: string, cursor: string | null) {
  return cursor ? `${path}?cursor=${encodeURIComponent(cursor)}` : path
}

export async function listOrganizations() {
  const all: Organization[] = []
  let cursor: string | null = null
  do {
    const page: Page<Organization> = await api(withCursor('/organizations/', cursor))
    all.push(...page.results)
    cursor = cursorFrom(page.next)
  } while (cursor)
  return all
}

export function createOrganization(values: { name: string }) {
  return api<Organization>('/organizations/', { method: 'POST', body: values })
}

const membersPath = (organizationId: string) => `/organizations/${organizationId}/members/`

export function listMembers(organizationId: string, cursor: string | null) {
  return api<Page<Member>>(withCursor(membersPath(organizationId), cursor))
}

export function addMember(organizationId: string, values: { email: string; role: Role }) {
  return api<Member>(membersPath(organizationId), { method: 'POST', body: values })
}

export function changeRole(organizationId: string, memberId: string, role: Role) {
  return api<Member>(`${membersPath(organizationId)}${memberId}/`, { method: 'PATCH', body: { role } })
}

export function removeMember(organizationId: string, memberId: string) {
  return api<undefined>(`${membersPath(organizationId)}${memberId}/`, { method: 'DELETE' })
}
