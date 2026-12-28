import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'
import { reset } from '@/mocks/store'
import { queryClient } from '@/services/query-client'
import { useSession } from '@/stores/session'

configure({ asyncUtilTimeout: 8000 })

// The code editor needs a real browser.
vi.mock('@/components/code/viewers', () => ({ DiffViewer: () => <p>Diff</p>, CodeViewer: () => <p>Code</p> }))

// jsdom lacks these, and the menus and layout use them.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Element.prototype.scrollIntoView ??= () => {}
window.scrollTo = () => {}

beforeEach(() => {
  reset()
  useSession.setState({ status: 'signed-out', user: null, accessToken: null })
  localStorage.clear()
})

afterEach(() => {
  cleanup()
  queryClient.clear()
})
