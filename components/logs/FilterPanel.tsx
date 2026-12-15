'use client'

import { useId, useState, type ReactNode } from 'react'
import { ChevronDown, SlidersHorizontal } from 'lucide-react'
import { Card } from '@/components/ui/card'

// On phones the filter fields fold behind a "Filters" button: open, they filled
// the whole first screen and pushed every log below the fold. From md up they
// are always shown. `lead` (search) stays visible at every size.
export function FilterPanel({ activeCount, lead, children }: { activeCount: number; lead?: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  return (
    <Card className="space-y-4 p-4 md:p-6">
      {lead}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex h-11 w-full items-center justify-between rounded-lg border border-border px-4 text-sm font-medium text-foreground md:hidden"
      >
        <span className="inline-flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4" aria-hidden />
          Filters
          {activeCount > 0 ? <span className="tabular-nums text-accent">({activeCount})</span> : null}
        </span>
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      <div id={panelId} className={`${open ? 'block' : 'hidden'} space-y-6 md:block`}>
        {children}
      </div>
    </Card>
  )
}
