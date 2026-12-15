'use client'

import { format, parseISO } from 'date-fns'
import { X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { ENTRY_TYPES } from '@/lib/constants'
import { countActiveFilters, type LogFilters } from '@/lib/log-filters'

interface ActiveFiltersProps {
  filters: LogFilters
  onChange: (patch: Partial<LogFilters>) => void
}

const DEADLINE_LABEL = { overdue: 'Overdue', next7: 'Due in 7 days', none: 'No deadline' } as const

function Chip({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <Badge variant="secondary" className="gap-1">
      {label}
      <button type="button" onClick={onClear} aria-label={`Remove filter ${label}`} className="ml-1 hover:text-foreground">
        <X className="h-3 w-3" />
      </button>
    </Badge>
  )
}

export function ActiveFilters({ filters, onChange }: ActiveFiltersProps) {
  if (countActiveFilters(filters) === 0) return null
  const sortChanged = filters.sortBy !== 'date' || filters.sortOrder !== 'desc'

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium text-foreground">Active filters:</span>
        {filters.search && <Chip label={`Search: ${filters.search}`} onClear={() => onChange({ search: '' })} />}
        {filters.types.map((type) => (
          <Chip
            key={type}
            label={ENTRY_TYPES.find((t) => t.value === type)?.label ?? type}
            onClear={() => onChange({ types: filters.types.filter((t) => t !== type) })}
          />
        ))}
        {filters.startDate && <Chip label={`From: ${format(parseISO(filters.startDate), 'MMM dd, yyyy')}`} onClear={() => onChange({ startDate: '' })} />}
        {filters.endDate && <Chip label={`To: ${format(parseISO(filters.endDate), 'MMM dd, yyyy')}`} onClear={() => onChange({ endDate: '' })} />}
        {filters.deadline && <Chip label={DEADLINE_LABEL[filters.deadline]} onClear={() => onChange({ deadline: undefined })} />}
        {filters.openTodos && <Chip label="Has open todos" onClear={() => onChange({ openTodos: false })} />}
        {sortChanged && (
          <Chip
            label={`Sort: ${filters.sortBy.replace('_', ' ')} (${filters.sortOrder})`}
            onClear={() => onChange({ sortBy: 'date', sortOrder: 'desc' })}
          />
        )}
      </div>
    </Card>
  )
}
