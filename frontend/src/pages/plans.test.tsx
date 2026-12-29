import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test } from 'vitest'
import { ada, apiError, mockApi, page, renderAt, signInAs } from '@/test/helpers'
import type { Role } from '@/types/api'

const ORG = '/organizations/o1'
const repository = { full_name: 'acme/shop', description: '', avatar_url: '', html_url: 'https://github.com/acme/shop', language: '', stars: 0, pushed_at: null, id: 'r1', default_branch: 'main', open_issues: 0, synced_at: '2026-01-01T00:00:00Z', allows_external_models: true, index_status: 'ready', index_error: '', indexed_at: null, indexed_sha: '', index_stats: {} }
const step = { description: 'Create the project with one page.', source: '', status: 'waiting', workflow_id: null, workflow_status: null, pull_request_url: '', is_closed: false, is_stuck: false }
const first = { ...step, id: 't1', title: 'Set up Django', source: 'Technology: Django' }
const second = { ...step, id: 't2', title: 'Sign up' }
const plan = { id: 'p1', name: 'Shop', description: 'An online shop.', documents: ['brief.pdf'], repository_id: 'r1', repository_name: 'acme/shop', created_by: 'Ada', created_by_id: 'u1', created_at: '2026-01-01T00:00:00Z', status: 'ready', summary: 'A small shop.', error: '', tasks: [first, second] }

function workspace(handlers: Parameters<typeof mockApi>[0] = {}, role: Role = 'member') {
  return mockApi({
    'GET /organizations/': [200, page([{ id: 'o1', name: 'Acme', slug: 'acme', role }])],
    [`GET ${ORG}/members/`]: [200, page([])],
    [`GET ${ORG}/repositories/`]: [200, page([repository])],
    [`GET ${ORG}/workflows/`]: [200, page([])],
    [`GET ${ORG}/plans/`]: [200, page([])],
    [`GET ${ORG}/plans/p1/`]: [200, plan],
    'GET /notifications/': [200, page([])],
    ...handlers,
  })
}
const current = (values: object) => ({ [`GET ${ORG}/plans/p1/`]: [200, { ...plan, status: 'active', tasks: [{ ...first, status: 'started', workflow_id: 'w1', ...values }, second] }] as [number, unknown] })

beforeEach(() => signInAs(ada))

test('a project and its documents are only sent after permission', async () => {
  const calls = workspace({ [`POST ${ORG}/plans/`]: [201, { ...plan, status: 'writing', tasks: [] }] })
  const router = renderAt('/app/plans')
  await userEvent.click(await screen.findByRole('link', { name: 'New plan' }))
  await userEvent.type(await screen.findByLabelText('Project name'), 'Shop')
  await userEvent.upload(screen.getByLabelText('Add documents'), new File(['Orders'], 'brief.md'))
  expect(screen.getByText('brief.md')).toBeVisible()
  const send = screen.getByRole('button', { name: 'Suggest tasks' })
  expect(send).toBeDisabled()
  await userEvent.click(screen.getByRole('checkbox'))
  await userEvent.click(send)
  await waitFor(() => expect(router.state.location.pathname).toBe('/app/plans/p1'))
  const body = calls.find(({ method }) => method === 'POST')?.body as FormData
  expect([body.get('name'), body.get('repository_id'), body.get('allows_external_models')]).toEqual(['Shop', 'r1', 'true'])
  expect((body.get('files') as File).name).toBe('brief.md')
})

test('a file the server cannot read is explained next to the files', async () => {
  workspace({ [`POST ${ORG}/plans/`]: [400, apiError('validation_error', 'Check the highlighted fields.', { files: ['scan.pdf has no text.'] })] })
  renderAt('/app/plans/new')
  await userEvent.type(await screen.findByLabelText('Project name'), 'Shop')
  await userEvent.upload(screen.getByLabelText('Add documents'), new File(['x'], 'scan.pdf'))
  await userEvent.click(screen.getByRole('checkbox'))
  await userEvent.click(screen.getByRole('button', { name: 'Suggest tasks' }))
  expect(await screen.findByText('scan.pdf has no text.')).toBeVisible()
})

test('suggested tasks can be reordered, edited, removed and added', async () => {
  const calls = workspace({ [`PATCH ${ORG}/plans/p1/tasks/`]: [200, plan] })
  const saved = () => (calls.findLast(({ method }) => method === 'PATCH')?.body as { tasks: { title: string }[] }).tasks.map(({ title }) => title)
  renderAt('/app/plans/p1')
  expect(await screen.findByText('Technology: Django')).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'Move Sign up up' }))
  await waitFor(() => expect(saved()).toEqual(['Sign up', 'Set up Django']))

  await userEvent.click(screen.getByRole('button', { name: 'Edit Sign up' }))
  const title = within(await screen.findByRole('dialog')).getByLabelText('Title')
  await userEvent.clear(title)
  await userEvent.type(title, 'Register')
  await userEvent.click(screen.getByRole('button', { name: 'Save task' }))
  await waitFor(() => expect(saved()).toEqual(['Set up Django', 'Register']))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

  await userEvent.click(screen.getByRole('button', { name: 'Remove Set up Django' }))
  await waitFor(() => expect(saved()).toEqual(['Sign up']))

  await userEvent.click(await screen.findByRole('button', { name: 'Add a task' }))
  await userEvent.type(screen.getByLabelText('Title'), 'Log in')
  expect(screen.getByRole('button', { name: 'Save task' })).toBeDisabled()
  await userEvent.type(screen.getByLabelText('What should be built?'), 'People log in with email.')
  await userEvent.click(screen.getByRole('button', { name: 'Save task' }))
  await waitFor(() => expect(saved()).toEqual(['Set up Django', 'Sign up', 'Log in']))
})

test('a merged pull request is what the plan waits for', async () => {
  workspace(current({ workflow_status: 'completed', pull_request_url: 'https://github.com/acme/shop/pull/1' }))
  renderAt('/app/plans/p1')
  expect(await screen.findByRole('link', { name: 'Open on GitHub' })).toHaveAttribute('href', 'https://github.com/acme/shop/pull/1')
  expect(screen.getByText('Starts after the task before it is merged')).toBeVisible()
})

test('a stuck step can be run again or skipped', async () => {
  const calls = workspace({ ...current({ workflow_status: 'failed', is_stuck: true }), [`POST ${ORG}/plans/p1/retry/`]: [200, plan] })
  renderAt('/app/plans/p1')
  expect(await screen.findByRole('button', { name: 'Skip it' })).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'Run it again' }))
  await waitFor(() => expect(calls.some(({ path }) => path.endsWith('/retry/'))).toBe(true))
})

test('viewers can read a plan but not change it', async () => {
  workspace({}, 'viewer')
  renderAt('/app/plans/p1')
  expect(await screen.findByText('Sign up')).toBeVisible()
  for (const name of ['Create tasks and start', 'Add a task', 'Delete plan', 'Edit Sign up']) expect(screen.queryByRole('button', { name })).toBeNull()
})
