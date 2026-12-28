import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { ada, apiError, mockApi, page, renderAt, signInAs } from '@/test/helpers'

const organizations = page([{ id: 'o1', name: 'Acme', slug: 'acme', role: 'owner' }])

test('signing in returns the user to the page they asked for', async () => {
  mockApi({
    'POST /auth/login/': [200, { access: 'token-1', user: ada }],
    'GET /organizations/': [200, organizations],
  })
  const router = renderAt('/app/settings/profile')
  await userEvent.type(await screen.findByLabelText('Email'), 'ada@example.com')
  await userEvent.type(screen.getByLabelText('Password'), 'correct-horse{Enter}')
  expect(await screen.findByRole('heading', { name: 'Profile' })).toBeVisible()
  expect(router.state.location.pathname).toBe('/app/settings/profile')
})

test('a wrong password shows the server message', async () => {
  mockApi({ 'POST /auth/login/': [401, apiError('authentication_failed', 'The email or password is incorrect.')] })
  renderAt('/login')
  await userEvent.type(await screen.findByLabelText('Email'), 'ada@example.com')
  await userEvent.type(screen.getByLabelText('Password'), 'wrong{Enter}')
  expect(await screen.findByRole('alert')).toHaveTextContent('The email or password is incorrect.')
})

test('registration checks input before calling the server, then shows field errors from it', async () => {
  const calls = mockApi({
    'POST /auth/register/': [400, apiError('validation_error', 'Check', { email: ['An account with this email exists.'] })],
  })
  renderAt('/register')
  await userEvent.type(await screen.findByLabelText('Name'), 'Ada')
  await userEvent.type(screen.getByLabelText('Email'), 'ada@example.com')
  await userEvent.type(screen.getByLabelText('Password'), 'short')
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
  expect(await screen.findByText('Use at least 10 characters.')).toBeVisible()
  expect(calls).toHaveLength(0)

  await userEvent.type(screen.getByLabelText('Password'), '-but-longer-now')
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
  expect(await screen.findByText('An account with this email exists.')).toBeVisible()
  expect(screen.getByLabelText('Email')).toBeInvalid()
})

test('the reset link is removed from the address and sent with the new password', async () => {
  const calls = mockApi({ 'POST /auth/password/reset/': [204] })
  const router = renderAt('/reset-password#uid=abc&token=t-1')
  await waitFor(() => expect(router.state.location.hash).toBe(''))
  await userEvent.type(screen.getByLabelText('New password'), 'a-brand-new-secret{Enter}')
  expect(await screen.findByRole('heading', { name: 'Password changed' })).toBeVisible()
  expect(calls[0]?.body).toEqual({ uid: 'abc', token: 't-1', password: 'a-brand-new-secret' })
})

test('signing out returns to sign in', async () => {
  signInAs(ada)
  mockApi({ 'GET /organizations/': [200, organizations], 'POST /auth/logout/': [204] })
  renderAt('/app')
  await userEvent.click(await screen.findByRole('button', { name: 'Account menu' }))
  await userEvent.click(await screen.findByRole('menuitem', { name: 'Sign out' }))
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeVisible()
})
