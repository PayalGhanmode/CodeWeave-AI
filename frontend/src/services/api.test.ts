import { expect, test } from 'vitest'
import { api } from '@/services/api'
import { restoreSession } from '@/services/auth'
import { useSession } from '@/stores/session'
import { ada, apiError, mockApi, signInAs } from '@/test/helpers'

const expired = apiError('token_not_valid', 'Expired')

test('an expired token is refreshed once for simultaneous requests, which are then retried', async () => {
  signInAs(ada)
  const calls = mockApi({
    'POST /auth/refresh/': [200, { access: 'token-2' }],
    'GET /auth/me/': ({ token }) => (token === 'Bearer token-2' ? [200, ada] : [401, expired]),
  })
  const results = await Promise.all([api('/auth/me/'), api('/auth/me/')])
  expect(results).toEqual([ada, ada])
  expect(calls.filter(({ path }) => path === '/auth/refresh/')).toHaveLength(1)
})

test('a rejected refresh signs the user out', async () => {
  signInAs(ada)
  mockApi({ 'POST /auth/refresh/': [401, expired], 'GET /auth/me/': [401, expired] })
  await expect(api('/auth/me/')).rejects.toMatchObject({ status: 401 })
  expect(useSession.getState()).toMatchObject({ status: 'signed-out', accessToken: null })
})

test('a server problem during refresh does not sign the user out', async () => {
  signInAs(ada)
  mockApi({ 'POST /auth/refresh/': [503], 'GET /auth/me/': [401, expired] })
  await expect(api('/auth/me/')).rejects.toMatchObject({ status: 503 })
  expect(useSession.getState().status).toBe('signed-in')
})

test('restoring a session reports signed in, signed out and unreachable', async () => {
  mockApi({ 'POST /auth/refresh/': [200, { access: 'token-2' }], 'GET /auth/me/': [200, ada] })
  await restoreSession()
  expect(useSession.getState()).toMatchObject({ status: 'signed-in', user: ada })

  mockApi({ 'POST /auth/refresh/': [401, expired] })
  await restoreSession()
  expect(useSession.getState().status).toBe('signed-out')

  mockApi({ 'POST /auth/refresh/': [502] })
  await restoreSession()
  expect(useSession.getState().status).toBe('unreachable')
})
