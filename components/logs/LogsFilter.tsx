'use client'

import { Search, X, Download, CalendarDays, FileText, AlarmClock } from 'lucide-react'
import { format, subDays, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from 'date-fns'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DatePicker } from '@/components/DatePicker'
import { ENTRY_TYPES, TYPE_COLORS } from '@/lib/constants'
import { countActiveFilters, type DeadlineFilter, type LogFilters } from '@/lib/log-filters'
import { FilterPanel } from './FilterPanel'

interface LogsFilterProps {
  filters: LogFilters
  searchInput: string
  isSearching: boolean
  onSearchChange: (value: string) => void
  onChange: (patch: Partial<LogFilters>) => void
  onExport: (format: 'csv' | 'json') => void
}

const SORT_OPTIONS = [
  ['date-desc', 'Date (newest)'],
  ['date-asc', 'Date (oldest)'],
  ['title-asc', 'Title (A-Z)'],
  ['title-desc', 'Title (Z-A)'],
  ['entry_type-asc', 'Type (A-Z)'],
  ['deadline-asc', 'Deadline (soonest)'],
  ['deadline-desc', 'Deadline (latest)'],
  ['created_at-desc', 'Created (newest)'],
  ['created_at-asc', 'Created (oldest)'],
  ['updated_at-desc', 'Updated (newest)'],
  ['updated_at-asc', 'Updated (oldest)'],
] as const

const DEADLINE_CHIPS: { value: DeadlineFilter; label: string }[] = [
  { value: 'overdue', label: 'Overdue' },
  { value: 'next7', label: 'Due in 7 days' },
  { value: 'none', label: 'No deadline' },
]

const day = (d: Date) => format(d, 'yyyy-MM-dd')
const QUICK_RANGES: { label: string; range: () => [Date, Date] }[] = [
  { label: 'Today', range: () => [new Date(), new Date()] },
  { label: 'This week', range: () => [startOfWeek(new Date(), { weekStartsOn: 1 }), endOfWeek(new Date(), { weekStartsOn: 1 })] },
  { label: 'This month', range: () => [startOfMonth(new Date()), endOfMonth(new Date())] },
  { label: 'Last 7 days', range: () => [subDays(new Date(), 7), new Date()] },
  { label: 'Last 30 days', range: () => [subDays(new Date(), 30), new Date()] },
]

export function LogsFilter({ filters, searchInput, isSearching, onSearchChange, onChange, onExport }: LogsFilterProps) {
  const toggleType = (type: string) =>
    onChange({ types: filters.types.includes(type) ? filters.types.filter((t) => t !== type) : [...filters.types, type] })

  const search = (
    <div className="relative">
      <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input
        type="text"
        placeholder="Search logs"
        aria-label="Search logs"
        value={searchInput}
        onChange={(e) => onSearchChange(e.target.value)}
        className="pl-10 pr-10"
      />
      {isSearching && (
        <div className="absolute right-3 top-1/2 -translate-y-1/2">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-accent border-t-transparent" />
        </div>
      )}
      {searchInput && !isSearching && (
        <button
          type="button"
          onClick={() => onSearchChange('')}
          aria-label="Clear search"
          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  )

  return (
    <FilterPanel activeCount={countActiveFilters({ ...filters, search: '' })} lead={search}>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <DatePicker value={filters.startDate} onChange={(v: string) => onChange({ startDate: v })} placeholder="Start date" />
        <DatePicker value={filters.endDate} onChange={(v: string) => onChange({ endDate: v })} placeholder="End date" />
        <select
          aria-label="Sort logs"
          value={`${filters.sortBy}-${filters.sortOrder}`}
          onChange={(e) => {
            const i = e.target.value.lastIndexOf('-')
            onChange({
              sortBy: e.target.value.slice(0, i) as LogFilters['sortBy'],
              sortOrder: e.target.value.slice(i + 1) as LogFilters['sortOrder'],
            })
          }}
          className="h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-accent"
        >
          {SORT_OPTIONS.map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => onExport('csv')} className="flex-1" title="Export matching logs as CSV">
            <Download className="-ml-1 mr-2 h-4 w-4" />
            CSV
          </Button>
          <Button variant="outline" onClick={() => onExport('json')} className="flex-1" title="Export matching logs as JSON">
            <Download className="-ml-1 mr-2 h-4 w-4" />
            JSON
          </Button>
        </div>
      </div>

      <div className="h-px bg-border" />

      <div className="space-y-4">
        <FilterRow icon={<CalendarDays className="h-5 w-5" />} label="Quick filters">
          {QUICK_RANGES.map(({ label, range }) => (
            <Button
              key={label}
              variant="outline"
              size="sm"
              onClick={() => {
                const [start, end] = range()
                onChange({ startDate: day(start), endDate: day(end) })
              }}
            >
              {label}
            </Button>
          ))}
        </FilterRow>
        <FilterRow icon={<AlarmClock className="h-5 w-5" />} label="Deadline and todos">
          {DEADLINE_CHIPS.map((chip) => (
            <Button
              key={chip.value}
              variant={filters.deadline === chip.value ? 'default' : 'outline'}
              size="sm"
              aria-pressed={filters.deadline === chip.value}
              onClick={() => onChange({ deadline: filters.deadline === chip.value ? undefined : chip.value })}
            >
              {chip.label}
            </Button>
          ))}
          <Button
            variant={filters.openTodos ? 'default' : 'outline'}
            size="sm"
            aria-pressed={filters.openTodos}
            onClick={() => onChange({ openTodos: !filters.openTodos })}
          >
            Has open todos
          </Button>
        </FilterRow>
        <FilterRow icon={<FileText className="h-5 w-5" />} label="Entry types">
          {ENTRY_TYPES.map((type) => (
            <Button
              key={type.value}
              variant={filters.types.includes(type.value) ? 'default' : 'outline'}
              size="sm"
              aria-pressed={filters.types.includes(type.value)}
              onClick={() => toggleType(type.value)}
              className={`transition-all ${filters.types.includes(type.value) ? TYPE_COLORS[type.value] : 'hover:border-accent'}`}
            >
              {type.label}
            </Button>
          ))}
        </FilterRow>
      </div>
    </FilterPanel>
  )
}

function FilterRow({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-3">
      <span className="flex shrink-0 items-center gap-2 text-sm font-semibold text-foreground md:w-44">
        {icon}
        {label}
      </span>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  )
}
