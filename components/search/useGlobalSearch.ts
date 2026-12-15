'use client'

import { useCallback, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useDebounce } from '@/lib/hooks/useDebounce'
import type { SearchHit } from '@/lib/db/logs'

export type { SearchHit }
export type SearchMode = 'suggest' | 'results'

const SUGGESTION_LIMIT = 8
const RESULTS_LIMIT = 50
const SEARCH_MIN_CHARS = 1
const RECENTS_KEY = 'logstack:recent-searches'
const RECENTS_MAX = 5

function loadRecents(): string[] {
  if (typeof window === 'undefined') return []
  try {
    const parsed = JSON.parse(window.localStorage.getItem(RECENTS_KEY) ?? '[]') as unknown
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : []
  } catch {
    return []
  }
}

export const hitHref = (hit: SearchHit) => `/dashboard/logs/${hit.id}/edit`

async function fetchHits(q: string, limit: number): Promise<SearchHit[]> {
  const res = await fetch(`/api/search?${new URLSearchParams({ q, limit: String(limit) })}`)
  if (!res.ok) throw new Error('Search failed')
  return (await res.json()).hits
}

export function useGlobalSearch() {
  const [query, setQueryState] = useState('')
  const [mode, setMode] = useState<SearchMode>('suggest')
  const [activeIndex, setActiveIndex] = useState(-1)
  const [recents, setRecents] = useState<string[]>(loadRecents)

  const debounced = useDebounce(query.trim(), 180)
  const canSearch = query.trim().length >= SEARCH_MIN_CHARS

  const suggest = useQuery({
    queryKey: ['search', 'suggest', debounced],
    queryFn: () => fetchHits(debounced, SUGGESTION_LIMIT),
    enabled: mode === 'suggest' && debounced.length >= SEARCH_MIN_CHARS,
    placeholderData: (previous) => previous,
    staleTime: 30_000,
  })
  const results = useQuery({
    queryKey: ['search', 'results', query.trim()],
    queryFn: () => fetchHits(query.trim(), RESULTS_LIMIT),
    enabled: mode === 'results',
  })

  const suggestions = useMemo(
    () => (mode === 'suggest' && debounced.length >= SEARCH_MIN_CHARS ? (suggest.data ?? []) : []),
    [mode, debounced, suggest.data]
  )

  const setQuery = useCallback((value: string) => {
    setQueryState(value)
    setActiveIndex(-1)
    setMode('suggest')
  }, [])

  const persistRecent = useCallback((raw: string) => {
    const term = raw.trim()
    if (!term) return
    setRecents((current) => {
      const next = [term, ...current.filter((r) => r.toLowerCase() !== term.toLowerCase())].slice(0, RECENTS_MAX)
      try {
        window.localStorage.setItem(RECENTS_KEY, JSON.stringify(next))
      } catch {
        /* storage full or blocked: not fatal */
      }
      return next
    })
  }, [])

  const enterResults = useCallback(() => {
    if (!canSearch) return
    persistRecent(query)
    setMode('results')
    setActiveIndex(-1)
  }, [canSearch, persistRecent, query])

  const backToSuggest = useCallback(() => {
    setMode('suggest')
    setActiveIndex(-1)
  }, [])

  const moveActive = useCallback(
    (delta: number) =>
      setActiveIndex((current) => {
        const count = suggestions.length
        if (count === 0) return -1
        const next = current + delta
        return next < 0 ? count - 1 : next >= count ? 0 : next
      }),
    [suggestions.length]
  )

  return {
    query,
    setQuery,
    mode,
    canSearch,
    suggestions,
    suggestionsLoading: suggest.isFetching && suggestions.length === 0,
    activeIndex,
    activeHit: activeIndex >= 0 ? suggestions[activeIndex] : undefined,
    moveActive,
    results: results.data ?? [],
    resultsLoading: results.isLoading,
    enterResults,
    backToSuggest,
    recents,
    persistRecent,
  }
}
