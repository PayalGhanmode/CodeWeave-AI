import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach } from 'vitest'
import { queryClient } from '@/services/query-client'
import { useSession } from '@/stores/session'

beforeEach(() => {
  useSession.setState({ status: 'signed-out', user: null, accessToken: null })
  localStorage.clear()
})

afterEach(() => {
  cleanup()
  queryClient.clear()
})
