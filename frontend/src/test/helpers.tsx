import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { vi } from 'vitest'
import { routes } from '@/routes'
import { queryClient } from '@/services/query-client'
import { useSession } from '@/stores/session'
import type { User } from '@/types/api'

export const ada: User = { id: 'u1', email: 'ada@example.com', name: 'Ada', created_at: '2026-01-01T00:00:00Z' }

export function signInAs(user: User) {
  useSession.getState().signedIn('token-1', user)
}

export function renderAt(path: string, state?: unknown) {
  const router = createMemoryRouter(routes, { initialEntries: [{ pathname: path.split('#')[0], hash: path.split('#')[1] ? `#${path.split('#')[1]}` : '', state }] })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}

export interface Call {
  method: string
  path: string
  body: unknown
  token: string | null
}
type Reply = [status: number, body?: unknown]

/** Replaces the network. Unexpected requests fail the test. */
export function mockApi(handlers: Record<string, Reply | ((call: Call) => Reply)>) {
  const calls: Call[] = []
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const call: Call = {
      method: init?.method ?? 'GET',
      path: String(input).replace('/api/v1', ''),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
      token: new Headers(init?.headers).get('Authorization'),
    }
    calls.push(call)
    const handler = handlers[`${call.method} ${call.path}`]
    if (!handler) throw new Error(`Unexpected request: ${call.method} ${call.path}`)
    const [status, body] = typeof handler === 'function' ? handler(call) : handler
    return new Response(body === undefined ? null : JSON.stringify(body), { status })
  })
  return calls
}

export const apiError = (code: string, message: string, fields = {}) => ({ error: { code, message, fields, request_id: 'r' } })
export const page = <T,>(results: T[], next: string | null = null) => ({ next, previous: null, results })
