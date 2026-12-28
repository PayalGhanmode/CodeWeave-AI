import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { createRouter } from '@/routes'
import { restoreSession } from '@/services/auth'
import { queryClient } from '@/services/query-client'
import '@/styles.css'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

void restoreSession()

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={createRouter()} />
    </QueryClientProvider>
  </StrictMode>,
)
