'use client'

import { useCallback, useMemo } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { parseLogFilters, toSearchParams, DEFAULT_FILTERS, type LogFilters } from '@/lib/log-filters'

/**
 * Log list filters kept in the URL, so refresh, Back and shared links keep them.
 * Changing any filter except the page goes back to page 1.
 */
export function useLogFilters() {
  const params = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const filters = useMemo(() => parseLogFilters(new URLSearchParams(params.toString())), [params])

  const go = useCallback(
    (next: LogFilters, mode: 'push' | 'replace') => {
      const qs = toSearchParams(next).toString()
      router[mode](qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    },
    [router, pathname]
  )

  /** A deliberate change: adds a history entry so Back undoes it. */
  const setFilters = useCallback(
    (patch: Partial<LogFilters>) => go({ ...filters, page: 1, ...patch }, 'push'),
    [filters, go]
  )
  /** Typing in search: replaces the entry so Back doesn't step through every keystroke. */
  const setSearch = useCallback((search: string) => go({ ...filters, page: 1, search }, 'replace'), [filters, go])
  const clear = useCallback(() => go({ ...DEFAULT_FILTERS, perPage: filters.perPage }, 'push'), [filters.perPage, go])

  return { filters, setFilters, setSearch, clear }
}
