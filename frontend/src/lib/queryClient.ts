import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes - reduces unnecessary refetches
      gcTime: 1000 * 60 * 10, // 10 minutes - keep unused data in cache longer
      retry: 1,
      refetchOnWindowFocus: false, // Disable auto-refetch on tab focus
    },
  },
})
