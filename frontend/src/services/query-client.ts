import { QueryClient } from '@tanstack/react-query'
import { ApiError } from '@/services/api'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (count, error) => {
        const isClientError = error instanceof ApiError && error.status >= 400 && error.status < 500
        return !isClientError && count < 2
      },
    },
  },
})
