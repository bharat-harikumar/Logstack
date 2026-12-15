import { Search } from 'lucide-react'
import type { UserFilter } from './adminView'

const FILTERS: { value: UserFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'admin', label: 'Admin' },
  { value: 'pending', label: 'Pending change' },
]

export function UsersToolbar({
  query,
  onQueryChange,
  filter,
  onFilterChange,
}: {
  query: string
  onQueryChange: (value: string) => void
  filter: UserFilter
  onFilterChange: (value: UserFilter) => void
}) {
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
      <div className="relative md:w-80">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Search email or name"
          aria-label="Search accounts"
          className="h-11 w-full rounded-md border border-border bg-background pl-9 pr-3 text-sm text-foreground focus:border-primary focus:outline-hidden focus:ring-1 focus:ring-primary"
        />
      </div>
      <div role="group" aria-label="Filter accounts" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => onFilterChange(f.value)}
            aria-pressed={filter === f.value}
            className={`h-9 shrink-0 rounded-full border px-4 text-xs font-semibold transition-colors ${
              filter === f.value
                ? 'border-primary bg-primary/15 text-primary'
                : 'border-border text-muted-foreground hover:text-foreground'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>
    </div>
  )
}
