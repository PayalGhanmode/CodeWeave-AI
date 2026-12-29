import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test } from 'vitest'
import { ada, mockApi, page, renderAt, signInAs } from '@/test/helpers'
import type { Role } from '@/types/api'
import { emptyStages } from '@/utils/workflow'

const ORG = '/organizations/o1'
const github = { full_name: 'acme/shop', description: 'Online shop', avatar_url: '', html_url: 'https://github.com/acme/shop', language: 'Python', stars: 3, pushed_at: null }
const repository = { ...github, id: 'r1', default_branch: 'main', open_issues: 2, synced_at: '2026-01-01T00:00:00Z', allows_external_models: true, index_status: 'ready', index_error: '', indexed_at: '2026-01-01T00:00:00Z', indexed_sha: 'abc1234def', index_stats: { files: 12, is_partial: false } }
const task = {
  id: 'w1',
  number: 7,
  title: 'Paginate orders',
  description: 'Add pagination to the order list.',
  repository_id: 'r1',
  repository_name: 'acme/shop',
  target_branch: 'main',
  status: 'queued',
  created_by: 'Ada',
  created_by_id: 'u1',
  created_at: '2026-01-01T00:00:00Z',
  finished_at: null,
}

/** A small workspace. Each test replaces only the answers it is about. */
function workspace(handlers: Parameters<typeof mockApi>[0] = {}, role: Role = 'owner') {
  return mockApi({
    'GET /organizations/': [200, page([{ id: 'o1', name: 'Acme', slug: 'acme', role }])],
    [`GET ${ORG}/members/`]: [200, page([])],
    [`GET ${ORG}/repositories/`]: [200, page([repository])],
    [`GET ${ORG}/workflows/`]: [200, page([task])],
    [`GET ${ORG}/activity/`]: [200, { results: [] }],
    [`GET ${ORG}/repositories/r1/commits/`]: [200, { results: [] }],
    [`GET ${ORG}/repositories/r1/branches/`]: [200, { results: ['main', 'next'] }],
    'GET /notifications/': [200, page([])],
    ...handlers,
  })
}

beforeEach(() => signInAs(ada))

test('a new workspace asks for a repository and searches GitHub for it', async () => {
  const calls = workspace({
    [`GET ${ORG}/repositories/`]: [200, page([])],
    [`GET ${ORG}/workflows/`]: [200, page([])],
    [`GET ${ORG}/repositories/search/?q=acme`]: [200, { results: [github] }],
    [`POST ${ORG}/repositories/`]: [201, repository],
  })
  const router = renderAt('/app')
  await userEvent.type(await screen.findByLabelText('Find a GitHub repository'), 'acme{Enter}')
  await userEvent.click(await screen.findByRole('button', { name: 'Connect acme/shop' }))
  const dialog = await screen.findByRole('dialog')
  // Code is only shared with AI models when someone chooses it.
  expect(within(dialog).getByRole('checkbox')).not.toBeChecked()
  await userEvent.click(within(dialog).getByRole('button', { name: 'Connect repository' }))
  await waitFor(() => expect(router.state.location.pathname).toBe('/app/repositories/r1'))
  expect(calls.find(({ method }) => method === 'POST')?.body).toEqual({ full_name: 'acme/shop', allows_external_models: false })
})

test('a task can be created from the dashboard', async () => {
  const calls = workspace({ [`POST ${ORG}/workflows/`]: [201, task], [`GET ${ORG}/workflows/w1/`]: [200, task] })
  const router = renderAt('/app')
  const send = await screen.findByRole('button', { name: 'Create task' })
  expect(send).toBeDisabled()
  await userEvent.type(screen.getByLabelText('What should change?'), 'Add pagination. Cover it with tests.')
  await userEvent.click(send)
  await waitFor(() => expect(router.state.location.pathname).toBe('/app/workflows/w1'))
  expect(calls.find(({ method }) => method === 'POST')?.body).toEqual({ title: 'Add pagination', description: 'Add pagination. Cover it with tests.', repository_id: 'r1', target_branch: 'main' })
  expect(await screen.findByText('Waiting in the queue')).toBeVisible()
})

test('a starter begins the sentence and waits for the rest', async () => {
  workspace()
  renderAt('/app')
  await userEvent.click(await screen.findByRole('button', { name: /Add a feature/ }))
  const field = screen.getByLabelText('What should change?')
  expect(field).toHaveFocus()
  expect(screen.getByRole('button', { name: 'Create task' })).toBeDisabled()
  await userEvent.type(field, 'export their orders')
  expect(field).toHaveValue('Add a way for people to export their orders')
  expect(screen.getByRole('button', { name: 'Create task' })).toBeEnabled()
})

test('the task form is checked before it is sent', async () => {
  const calls = workspace()
  renderAt('/app/tasks/new')
  await userEvent.click(await screen.findByRole('button', { name: 'Add to queue' }))
  expect(await screen.findByText('Give the task a short title.')).toBeVisible()
  expect(await screen.findByRole('option', { name: 'next' })).toBeInTheDocument()
  expect(calls.some(({ method }) => method === 'POST')).toBe(false)
})

test('no task can start on a repository that is closed to AI models', async () => {
  workspace({ [`GET ${ORG}/repositories/`]: [200, page([{ ...repository, allows_external_models: false }])] })
  renderAt('/app/tasks/new')
  expect(await screen.findByText('This repository is closed to AI models')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Add to queue' })).toBeDisabled()
})

test('an empty repository says what to do next', async () => {
  workspace({ [`GET ${ORG}/repositories/r1/branches/`]: [200, { results: [] }] })
  renderAt('/app/repositories/r1')
  expect(await screen.findByText('This repository is empty')).toBeVisible()
  expect(screen.getByRole('link', { name: 'Add a file on GitHub' })).toHaveAttribute('href', 'https://github.com/acme/shop/new/main')
})

test('code is searched and each result points to its exact lines', async () => {
  const match = { id: 1, path: 'shop/cart.py', language: 'python', symbol: 'cart_total', start_line: 4, end_line: 5, content: 'def cart_total(items):\n    return 0' }
  const calls = workspace({ [`POST ${ORG}/repositories/r1/search/`]: [200, { terms: ['cart', 'total'], commit_sha: 'abc1234def', results: [match] }] })
  renderAt('/app/repositories/r1')
  await userEvent.click(await screen.findByRole('button', { name: 'Search code' }))
  await userEvent.type(screen.getByLabelText('Search the code'), 'cart total{Enter}')
  expect(await screen.findByRole('link', { name: 'Open shop/cart.py on GitHub' })).toHaveAttribute('href', 'https://github.com/acme/shop/blob/abc1234def/shop/cart.py#L4-L5')
  expect(screen.getByText('cart', { selector: 'mark' })).toBeVisible()
  expect(calls.find(({ method }) => method === 'POST')?.body).toEqual({ query: 'cart total' })
})

test('code that was never read can be read with one click', async () => {
  const unread = { ...repository, index_status: 'none', indexed_at: null, indexed_sha: '', index_stats: {} }
  const calls = workspace({ [`GET ${ORG}/repositories/`]: [200, page([unread])], [`POST ${ORG}/repositories/r1/index/`]: [202, unread] })
  renderAt('/app/repositories/r1')
  await userEvent.click(await screen.findByRole('button', { name: 'Search code' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Read the code' }))
  await waitFor(() => expect(calls.some(({ method }) => method === 'POST')).toBe(true))
})

test('an old untested change can be read or run again', async () => {
  const stages = emptyStages().map((stage, index) => ({ ...stage, status: index < 4 ? 'completed' : 'waiting' }))
  const changes = [{ path: 'math.py', language: 'python', summary: 'Refuses zero.', before: '', after: 'x = 1' }]
  workspace({ [`GET ${ORG}/workflows/w1/`]: [200, { ...task, status: 'drafted', finished_at: '2026-01-01T00:05:00Z', stages, events: [], changes }] })
  const router = renderAt('/app/workflows/w1')
  expect(await screen.findByText('This change was never tested')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Run again with tests' })).toBeVisible()
  await userEvent.click(screen.getByRole('link', { name: 'Read the change' }))
  await waitFor(() => expect(router.state.location.pathname).toBe('/app/workflows/w1/changes'))
  expect((await screen.findAllByText('math.py')).length).toBeGreaterThan(0)
})

test('a failed task explains why and can be tried again', async () => {
  const stages = emptyStages().map((stage, index) => ({ ...stage, status: index === 0 ? 'failed' : 'waiting' }))
  const events = [{ id: 1, at: 0, stage: 'requirements', tone: 'error', text: 'The free limit is used up.' }]
  const calls = workspace({ [`GET ${ORG}/workflows/w1/`]: [200, { ...task, status: 'failed', stages, events }], [`POST ${ORG}/workflows/w1/start/`]: [202, task] })
  renderAt('/app/workflows/w1')
  expect((await screen.findAllByText('The free limit is used up.')).length).toBeGreaterThan(0)
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
  await waitFor(() => expect(calls.some(({ method }) => method === 'POST')).toBe(true))
})

test('a task is deleted after a confirmation', async () => {
  let isDeleted = false
  const calls = workspace({
    [`GET ${ORG}/workflows/`]: () => [200, page(isDeleted ? [] : [task])],
    [`GET ${ORG}/workflows/w1/`]: [200, task],
    [`DELETE ${ORG}/workflows/w1/`]: () => {
      isDeleted = true
      return [204]
    },
  })
  const router = renderAt('/app/workflows/w1')
  await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
  expect(calls.some(({ method }) => method === 'DELETE')).toBe(false)
  await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete task' }))
  await waitFor(() => expect(router.state.location.pathname).toBe('/app/workflows'))
  expect(await screen.findByText('No tasks yet')).toBeVisible()
})

test('only the creator or an admin can delete a task from the list', async () => {
  const others = { ...task, id: 'w2', title: 'Sort orders', created_by_id: 'u2' }
  workspace({ [`GET ${ORG}/workflows/`]: [200, page([task, others])] }, 'member')
  renderAt('/app/workflows')
  expect(await screen.findByRole('button', { name: 'Delete Paginate orders' })).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Delete Sort orders' })).toBeNull()
})

test('viewers get no controls that the server would refuse', async () => {
  workspace({ [`GET ${ORG}/workflows/w1/`]: [200, task] }, 'viewer')
  renderAt('/app/workflows/w1')
  expect(await screen.findByRole('heading', { name: 'Paginate orders' })).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull()
})

test('approving needs an explicit confirmation', async () => {
  const stages = emptyStages().map((stage) => ({ ...stage, status: stage.key === 'approval' ? 'running' : 'completed' }))
  const results = { score: 95, coverage: 90, findings: [], tests: [{ name: 'test_a', file: 'test_a.py', status: 'passed', durationMs: 3 }], testProblem: '' }
  const changes = [{ path: 'a.py', language: 'python', summary: 'Adds pages.', before: '', after: 'x = 1' }]
  const finished = { ...task, status: 'awaiting_approval', stages, results, changes, change_hash: 'abc', publish_branch: 'codeweave/task-1-abc' }
  const calls = workspace({ [`GET ${ORG}/workflows/w1/`]: [200, finished], [`POST ${ORG}/workflows/w1/decision/`]: [204] })
  const router = renderAt('/app/approvals/w1')
  await userEvent.click(await screen.findByRole('button', { name: 'Approve changes' }))
  const dialog = await screen.findByRole('dialog')
  const submit = within(dialog).getByRole('button', { name: 'Approve and open pull request' })
  expect(submit).toBeDisabled()
  await userEvent.click(within(dialog).getByRole('checkbox'))
  await userEvent.click(submit)
  await waitFor(() => expect(router.state.location.pathname).toBe('/app/workflows/w1'))
  expect(calls.find(({ method }) => method === 'POST')?.body).toEqual({ type: 'approve', comment: '', change_hash: 'abc' })
})

test('a change without test results is high risk and needs a reason', async () => {
  const stages = emptyStages().map((stage) => ({ ...stage, status: stage.key === 'approval' ? 'running' : 'completed' }))
  const results = { score: 60, coverage: 0, findings: [], tests: [], testProblem: 'The tests could not run' }
  const waiting = { ...task, status: 'awaiting_approval', stages }
  workspace({ [`GET ${ORG}/workflows/`]: [200, page([waiting])], [`GET ${ORG}/workflows/w1/`]: [200, { ...waiting, results, changes: [], change_hash: 'abc' }] })
  renderAt('/app/approvals')
  expect(await screen.findByText('The tests could not run')).toBeVisible()
  await userEvent.click(screen.getByRole('link', { name: 'Review and decide' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Approve changes' }))
  await userEvent.click(within(await screen.findByRole('dialog')).getByRole('checkbox'))
  expect(screen.getByRole('button', { name: 'Approve and open pull request' })).toBeDisabled()
})

test('a finished task links to its pull request', async () => {
  const stages = emptyStages().map((stage) => ({ ...stage, status: 'completed' }))
  const url = 'https://github.com/acme/shop/pull/1'
  workspace({ [`GET ${ORG}/workflows/w1/`]: [200, { ...task, status: 'completed', stages, pull_request_url: url }] })
  renderAt('/app/workflows/w1')
  expect(await screen.findByRole('link', { name: 'Open on GitHub' })).toHaveAttribute('href', url)
})

test('the guide shows real progress and starts the tour', async () => {
  workspace()
  renderAt('/app/guide')
  const steps = await screen.findByRole('region', { name: 'Your first steps' })
  await waitFor(() => expect(within(steps).getAllByLabelText('Done')).toHaveLength(3))
  expect(within(steps).getByRole('link', { name: /Add a member/ })).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'Take the tour' }))
  expect(await screen.findByRole('dialog', { name: 'Start with your code' })).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'Next' }))
  expect(await screen.findByRole('dialog', { name: 'Give the agents work' })).toBeVisible()
})
