import { useQuery } from '@tanstack/react-query'
import { signOut } from 'next-auth/react'
import type { Log } from '@/lib/types'
import { localNow, toSearchParams, type LogFilters } from '@/lib/log-filters'

interface UseLogsResult {
  logs: Log[]
  total: number
}

/** One page of logs for the URL query. A 401 (signed out or session revoked) goes to login. */
export async function fetchLogsPage(query: string): Promise<UseLogsResult> {
  const params = new URLSearchParams(query)
  // Deadlines are stored in local time; the server compares against the browser's clock.
  params.set('now', localNow())
  const response = await fetch(`/api/logs?${params.toString()}`)
  if (response.status === 401) {
    await signOut({ callbackUrl: '/login' })
    throw new Error('Signed out')
  }
  if (!response.ok) throw new Error('Failed to fetch logs')
  return response.json()
}

export function useLogs(filters: LogFilters) {
  const query = toSearchParams(filters).toString()
  return useQuery({
    queryKey: ['logs', query],
    queryFn: () => fetchLogsPage(query),
    placeholderData: (previous) => previous,
    staleTime: 30 * 1000,
    refetchInterval: 30 * 1000,
  })
}
