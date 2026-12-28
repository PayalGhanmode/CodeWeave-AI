import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test } from 'vitest'
import { ada, mockApi, page, renderAt, signInAs } from '@/test/helpers'

beforeEach(() => {
  signInAs(ada)
  mockApi({ 'GET /organizations/': [200, page([{ id: 'o1', name: 'Acme', slug: 'acme', role: 'owner' }])] })
})

test('the dashboard says what to do next and leads there', async () => {
  const router = renderAt('/app')
  const next = await screen.findByRole('region', { name: /is waiting for your approval/ })
  await userEvent.click(within(next).getByRole('link', { name: /Review and decide/ }))
  expect(await screen.findByRole('heading', { name: 'Your decision' })).toBeVisible()
  expect(router.state.location.pathname).toMatch(/^\/app\/approvals\/wf-/)
})

test('approving needs an explicit confirmation', async () => {
  const router = renderAt('/app/approvals/wf-1047')
  await userEvent.click(await screen.findByRole('button', { name: 'Approve changes' }))
  const dialog = await screen.findByRole('dialog')
  const submit = within(dialog).getByRole('button', { name: 'Approve and open pull request' })
  expect(submit).toBeDisabled()
  await userEvent.type(within(dialog).getByRole('textbox'), 'Checked with the team')
  expect(submit).toBeDisabled()
  await userEvent.click(within(dialog).getByRole('checkbox'))
  await userEvent.click(submit)
  await waitFor(() => expect(router.state.location.pathname).toBe('/app/workflows/wf-1047'))
})

test('a new task is checked, then opens its live workspace', async () => {
  const router = renderAt('/app/tasks/new')
  const start = await screen.findByRole('button', { name: 'Start agents' })
  await userEvent.click(start)
  expect(await screen.findByText('Give the task a short title.')).toBeVisible()

  await userEvent.click(screen.getByRole('button', { name: 'Speed up a slow list' }))
  await userEvent.click(start)
  await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/app\/workflows\/wf-/))
  expect(await screen.findByRole('heading', { name: 'Speed up a slow list' })).toBeVisible()
})

test('agents cannot start on a private repository without consent', async () => {
  renderAt('/app/tasks/new?repository=billing-service')
  expect(await screen.findByText('This private repository is blocked from outside models')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Start agents' })).toBeDisabled()
})
