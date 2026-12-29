import { useSession } from '@/stores/session'

const API_URL = `${import.meta.env.VITE_API_URL ?? ''}/api/v1`

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fields: Record<string, string[]>

  constructor(status: number, code: string, message: string, fields: Record<string, string[]> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fields = fields
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  /** Public calls send no access token and never trigger a session refresh. */
  isPublic?: boolean
}

async function send(path: string, { method = 'GET', body, isPublic }: RequestOptions) {
  const headers: Record<string, string> = {}
  // The browser sets the type of a form itself, because it contains a boundary.
  const isForm = body instanceof FormData
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json'
  const token = useSession.getState().accessToken
  if (token && !isPublic) headers.Authorization = `Bearer ${token}`
  try {
    return await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
      credentials: 'include',
    })
  } catch {
    throw new ApiError(0, 'network_error', 'The server cannot be reached. Check your connection and try again.')
  }
}

async function toError(response: Response) {
  try {
    const { error } = await response.json()
    return new ApiError(response.status, error.code, error.message, error.fields)
  } catch {
    return new ApiError(response.status, 'unexpected_response', 'The server could not complete the request. Try again shortly.')
  }
}

async function read<T>(response: Response): Promise<T> {
  if (!response.ok) throw await toError(response)
  const text = await response.text()
  return (text ? JSON.parse(text) : undefined) as T
}

let refreshing: Promise<string> | null = null

/** Simultaneous callers share one request, because each refresh token works only once. */
export function refreshAccessToken(): Promise<string> {
  refreshing ??= send('/auth/refresh/', { method: 'POST', isPublic: true })
    .then((response) => read<{ access: string }>(response))
    .then(({ access }) => {
      useSession.setState({ accessToken: access })
      return access
    })
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await send(path, options)
  if (response.status !== 401 || options.isPublic) return read<T>(response)
  try {
    await refreshAccessToken()
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) useSession.getState().signedOut()
    throw error
  }
  return read<T>(await send(path, options))
}
