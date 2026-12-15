'use client'

import { useRouter } from 'next/navigation'
import { ArrowLeft, CornerDownLeft, Search, X } from 'lucide-react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { SearchHitRow } from './SearchHitRow'
import { hitHref, useGlobalSearch, type SearchHit } from './useGlobalSearch'

// Full-screen on phones, a centered panel from sm up. Radix handles the focus
// trap, Esc and returning focus to the button that opened it.
export function GlobalSearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-60 bg-black/60" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-60 flex flex-col bg-background sm:inset-x-0 sm:top-[10vh] sm:bottom-auto sm:mx-auto sm:max-h-[75vh] sm:w-full sm:max-w-2xl sm:rounded-2xl sm:border sm:border-border sm:shadow-2xl"
        >
          <DialogPrimitive.Title className="sr-only">Search your logs</DialogPrimitive.Title>
          {open ? <SearchBody onClose={onClose} /> : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

// Mounted only while open, so each open starts with an empty box.
function SearchBody({ onClose }: { onClose: () => void }) {
  const router = useRouter()
  const s = useGlobalSearch()

  const handleSelect = (hit: SearchHit) => {
    s.persistRecent(s.query)
    onClose()
    router.push(hitHref(hit))
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && s.mode === 'results') {
      e.preventDefault()
      e.stopPropagation()
      s.backToSuggest()
      return
    }
    if (s.mode !== 'suggest') return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      s.moveActive(1)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      s.moveActive(-1)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (s.activeHit) handleSelect(s.activeHit)
      else s.enterResults()
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col" onKeyDown={handleKeyDown}>
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-3">
        {s.mode === 'results' ? (
          <button type="button" onClick={s.backToSuggest} className="rounded-lg p-2 hover:bg-muted" aria-label="Back to suggestions">
            <ArrowLeft className="h-5 w-5 text-muted-foreground" />
          </button>
        ) : (
          <Search className="ml-2 h-5 w-5 text-muted-foreground" aria-hidden />
        )}
        <input
          autoFocus
          value={s.query}
          onChange={(e) => s.setQuery(e.target.value)}
          maxLength={100}
          placeholder="Search titles, descriptions and todos"
          className="flex-1 bg-transparent text-base text-foreground outline-none! placeholder:text-muted-foreground"
          aria-label="Search query"
          autoComplete="off"
          role="combobox"
          aria-expanded={s.suggestions.length > 0}
          aria-controls="search-suggestion-list"
          aria-activedescendant={s.activeIndex >= 0 ? `search-option-${s.activeIndex}` : undefined}
        />
        <DialogPrimitive.Close
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border hover:bg-muted"
          aria-label="Close search"
        >
          <X className="h-4 w-4" />
        </DialogPrimitive.Close>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain p-2">
        {s.mode === 'suggest' ? <SuggestBody s={s} onSelect={handleSelect} /> : <ResultsBody s={s} onSelect={handleSelect} />}
      </div>
    </div>
  )
}

type Search = ReturnType<typeof useGlobalSearch>

function Rows() {
  return (
    <div className="space-y-2 px-2 py-2" aria-hidden>
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-14 rounded-xl bg-muted" />
      ))}
    </div>
  )
}

function SuggestBody({ s, onSelect }: { s: Search; onSelect: (hit: SearchHit) => void }) {
  if (!s.canSearch) {
    return s.recents.length > 0 ? (
      <div className="px-2 py-2">
        <p className="mb-2 px-2 text-xs text-muted-foreground">Recent searches</p>
        {s.recents.map((term) => (
          <button
            key={term}
            type="button"
            onClick={() => s.setQuery(term)}
            className="w-full rounded-xl px-4 py-2.5 text-left text-sm text-foreground hover:bg-muted"
          >
            {term}
          </button>
        ))}
      </div>
    ) : (
      <p className="px-4 py-10 text-center text-sm text-muted-foreground">Search every log you&apos;ve written</p>
    )
  }
  if (s.suggestionsLoading) return <Rows />
  if (s.suggestions.length === 0) {
    return <p className="px-6 py-10 text-center text-sm text-muted-foreground">No logs match “{s.query.trim()}”</p>
  }
  return (
    <>
      <ul id="search-suggestion-list" role="listbox" aria-label="Suggestions">
        {s.suggestions.map((hit, i) => (
          <li key={hit.id}>
            <SearchHitRow hit={hit} query={s.query.trim()} active={i === s.activeIndex} optionId={`search-option-${i}`} onSelect={onSelect} />
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={s.enterResults}
        className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm text-accent hover:bg-muted"
      >
        See all results for “{s.query.trim()}”
        <CornerDownLeft className="h-4 w-4" aria-hidden />
      </button>
    </>
  )
}

function ResultsBody({ s, onSelect }: { s: Search; onSelect: (hit: SearchHit) => void }) {
  if (s.resultsLoading) return <Rows />
  return (
    <div>
      <p className="px-3 pb-2 pt-1 text-sm text-muted-foreground" aria-live="polite">
        {s.results.length === 50 ? 'First 50 results' : `${s.results.length} result${s.results.length === 1 ? '' : 's'}`} for{' '}
        <span className="font-semibold text-foreground">“{s.query.trim()}”</span>
      </p>
      {s.results.length === 0 ? (
        <p className="px-6 py-10 text-center text-sm text-muted-foreground">No logs match</p>
      ) : (
        <ul>
          {s.results.map((hit) => (
            <li key={hit.id}>
              <SearchHitRow hit={hit} query={s.query.trim()} onSelect={onSelect} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
