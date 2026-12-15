'use client'

import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react'
import { forwardRef, type ComponentPropsWithoutRef } from 'react'
import { cn } from '@/lib/utils'

/** A column heading that sorts its table: arrow up ascending, down descending, a faint mark when unsorted. */
export const SortButton = forwardRef<
  HTMLButtonElement,
  ComponentPropsWithoutRef<'button'> & { sort: 'asc' | 'desc' | false; onToggle: () => void }
>(function SortButton({ children, sort, onToggle, className, onClick, ...props }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={(event) => {
        onClick?.(event)
        if (!event.defaultPrevented) onToggle()
      }}
      className={cn(
        'group/sort -mx-1.5 inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 uppercase transition-colors hover:bg-muted hover:text-foreground',
        sort && 'text-accent',
        className
      )}
      {...props}
    >
      {children}
      {sort === 'asc' ? (
        <ArrowUp className="size-3.5" aria-hidden />
      ) : sort === 'desc' ? (
        <ArrowDown className="size-3.5" aria-hidden />
      ) : (
        <ChevronsUpDown className="size-3.5 opacity-40 transition-opacity group-hover/sort:opacity-80" aria-hidden />
      )}
    </button>
  )
})
