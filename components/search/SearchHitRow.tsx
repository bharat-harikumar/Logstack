'use client'

import { FileText } from 'lucide-react'
import { splitHighlight } from '@/lib/search/highlight'
import { ENTRY_TYPES } from '@/lib/constants'
import type { SearchHit } from './useGlobalSearch'

function formatShortDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

function Highlighted({ text, query }: { text: string; query: string }) {
  return (
    <>
      {splitHighlight(text, query).map((part, i) =>
        part.match ? (
          <mark key={i} className="bg-transparent font-semibold text-accent">{part.text}</mark>
        ) : (
          <span key={i}>{part.text}</span>
        )
      )}
    </>
  )
}

export function SearchHitRow({
  hit,
  query,
  active = false,
  optionId,
  onSelect,
}: {
  hit: SearchHit
  query: string
  active?: boolean
  optionId?: string
  onSelect: (hit: SearchHit) => void
}) {
  const type = ENTRY_TYPES.find((t) => t.value === hit.entryType)?.label ?? hit.entryType
  return (
    <button
      type="button"
      id={optionId}
      role="option"
      aria-selected={active}
      onClick={() => onSelect(hit)}
      className={`flex w-full items-start gap-3 rounded-xl px-4 py-3 text-left transition-colors ${active ? 'bg-accent/10' : 'hover:bg-muted'}`}
    >
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted">
        <FileText className="h-4 w-4 text-muted-foreground" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-foreground">
          <Highlighted text={hit.title} query={query} />
        </span>
        {hit.snippet ? (
          <span className="mt-0.5 block line-clamp-2 wrap-break-word text-sm text-muted-foreground">
            <Highlighted text={hit.snippet} query={query} />
          </span>
        ) : null}
        <span className="mt-1 block truncate text-xs text-muted-foreground">
          {type} · {formatShortDate(hit.date)}
        </span>
      </span>
    </button>
  )
}
