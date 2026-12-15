import { useQuery } from '@tanstack/react-query'
import type { Log } from '@/lib/types'
import { localNow, toSearchParams, type LogFilters } from '@/lib/log-filters'

interface UseLogsResult {
  logs: Log[]
  total: number
}

export function useLogs(filters: LogFilters) {
  const query = toSearchParams(filters).toString()
  return useQuery({
    queryKey: ['logs', query],
    queryFn: async (): Promise<UseLogsResult> => {
      const params = new URLSearchParams(query)
      // Deadlines are stored in local time; the server compares against the browser's clock.
      params.set('now', localNow())
      const response = await fetch(`/api/logs?${params.toString()}`)
      if (!response.ok) {
        if (response.status === 401) return { logs: [], total: 0 }
        throw new Error('Failed to fetch logs')
      }
      return response.json()
    },
    placeholderData: (previous) => previous,
    staleTime: 30 * 1000,
    refetchInterval: 30 * 1000,
  })
}
