import { api, ApiError, refreshAccessToken } from '@/services/api'
import { queryClient } from '@/services/query-client'
import { useSession } from '@/stores/session'
import type { User } from '@/types/api'

interface SessionResponse {
  access: string
  user: User
}

function begin({ access, user }: SessionResponse) {
  // Data cached for a previous account must not be shown to this one.
  queryClient.clear()
  useSession.getState().signedIn(access, user)
}

export async function login(values: { email: string; password: string }) {
  begin(await api<SessionResponse>('/auth/login/', { method: 'POST', body: values, isPublic: true }))
}

export async function register(values: { name: string; email: string; password: string }) {
  begin(await api<SessionResponse>('/auth/register/', { method: 'POST', body: values, isPublic: true }))
}

export async function logout() {
  await api('/auth/logout/', { method: 'POST', isPublic: true })
  useSession.getState().signedOut()
  queryClient.clear()
}

export async function restoreSession() {
  useSession.setState({ status: 'loading' })
  try {
    const access = await refreshAccessToken()
    const user = await api<User>('/auth/me/')
    useSession.getState().signedIn(access, user)
  } catch (error) {
    const isSignedOut = error instanceof ApiError && (error.status === 401 || error.status === 403)
    if (isSignedOut) useSession.getState().signedOut()
    else useSession.setState({ status: 'unreachable' })
  }
}

export function requestPasswordReset(values: { email: string }) {
  return api<undefined>('/auth/password/forgot/', { method: 'POST', body: values, isPublic: true })
}

export function resetPassword(values: { uid: string; token: string; password: string }) {
  return api<undefined>('/auth/password/reset/', { method: 'POST', body: values, isPublic: true })
}

export async function updateProfile(values: { name: string }) {
  const user = await api<User>('/auth/me/', { method: 'PATCH', body: values })
  useSession.getState().setUser(user)
}
