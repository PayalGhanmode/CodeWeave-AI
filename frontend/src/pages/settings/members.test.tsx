import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { ada, apiError, mockApi, page, renderAt, signInAs } from '@/test/helpers'
import type { Role } from '@/types/api'

const member = (id: string, name: string, role: Role) => ({
  id: `m-${id}`,
  user_id: id,
  name,
  email: `${name.toLowerCase()}@example.com`,
  role,
  created_at: '2026-01-01T00:00:00Z',
})
const as = (role: Role) => page([{ id: 'o1', name: 'Acme', slug: 'acme', role }])
const MEMBERS = '/organizations/o1/members/'

test('an admin cannot edit the owner or grant ownership', async () => {
  signInAs(ada)
  mockApi({
    'GET /organizations/': [200, as('admin')],
    [`GET ${MEMBERS}`]: [200, page([member('u1', 'Ada', 'admin'), member('u2', 'Grace', 'owner')])],
  })
  renderAt('/app/settings/members')
  const adaRole = await screen.findByLabelText('Role for Ada')
  expect(within(adaRole).queryByRole('option', { name: 'Owner' })).toBeNull()
  expect(screen.queryByLabelText('Role for Grace')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Remove Grace' })).toBeNull()
})

test('a viewer sees members and can only leave', async () => {
  signInAs(ada)
  mockApi({
    'GET /organizations/': [200, as('viewer')],
    [`GET ${MEMBERS}`]: [200, page([member('u1', 'Ada', 'viewer'), member('u2', 'Grace', 'owner')])],
  })
  renderAt('/app/settings/members')
  expect(await screen.findByText('grace@example.com')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Add member' })).toBeNull()
  expect(screen.getByRole('button', { name: 'Leave Acme' })).toBeEnabled()
})

test('removing a member asks first, and a refusal is shown in the dialog', async () => {
  signInAs(ada)
  const calls = mockApi({
    'GET /organizations/': [200, as('owner')],
    [`GET ${MEMBERS}`]: [200, page([member('u1', 'Ada', 'owner'), member('u2', 'Grace', 'member')])],
    [`DELETE ${MEMBERS}m-u2/`]: [409, apiError('conflict', 'This cannot be done.')],
  })
  renderAt('/app/settings/members')
  await userEvent.click(await screen.findByRole('button', { name: 'Remove Grace' }))
  const dialog = await screen.findByRole('dialog', { name: 'Remove Grace?' })
  expect(calls.some(({ method }) => method === 'DELETE')).toBe(false)
  await userEvent.click(within(dialog).getByRole('button', { name: 'Remove member' }))
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('This cannot be done.')
})

test('more members load from the next page', async () => {
  signInAs(ada)
  mockApi({
    'GET /organizations/': [200, as('viewer')],
    [`GET ${MEMBERS}`]: [200, page([member('u1', 'Ada', 'viewer')], `http://api/x/?cursor=a%3D`)],
    [`GET ${MEMBERS}?cursor=a%3D`]: [200, page([member('u2', 'Grace', 'owner')])],
  })
  renderAt('/app/settings/members')
  await userEvent.click(await screen.findByRole('button', { name: 'Show more' }))
  expect(await screen.findByText('grace@example.com')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull()
})
