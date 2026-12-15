import { z } from 'zod'

export const SORT_KEYS = ['date', 'title', 'entry_type', 'deadline', 'created_at', 'updated_at'] as const
export type SortKey = (typeof SORT_KEYS)[number]
export type DeadlineFilter = 'overdue' | 'next7' | 'none'

export interface LogFilters {
  search: string
  types: string[]
  startDate: string
  endDate: string
  deadline?: DeadlineFilter
  openTodos: boolean
  sortBy: SortKey
  sortOrder: 'asc' | 'desc'
  page: number
  perPage: number
}

export const DEFAULT_FILTERS: LogFilters = {
  search: '',
  types: [],
  startDate: '',
  endDate: '',
  deadline: undefined,
  openTodos: false,
  sortBy: 'date',
  sortOrder: 'desc',
  page: 1,
  perPage: 10,
}

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
// Each field falls back to its default on a bad value, so a hand-edited URL never breaks the page.
const schema = z.object({
  search: z.string().max(200).catch(''),
  types: z.string().max(500).transform((s) => s.split(',').filter(Boolean)).catch([]),
  startDate: day.catch(''),
  endDate: day.catch(''),
  deadline: z.enum(['overdue', 'next7', 'none']).optional().catch(undefined),
  openTodos: z.enum(['1', 'true']).transform(() => true).catch(false),
  sortBy: z.enum(SORT_KEYS).catch('date'),
  sortOrder: z.enum(['asc', 'desc']).catch('desc'),
  page: z.coerce.number().int().min(1).max(100000).catch(1),
  perPage: z.coerce.number().int().refine((n) => [10, 25, 50, 100].includes(n)).catch(10),
})

export function parseLogFilters(params: URLSearchParams): LogFilters {
  const raw = Object.fromEntries(Object.keys(DEFAULT_FILTERS).map((k) => [k, params.get(k) ?? undefined]))
  return schema.parse(raw) as LogFilters
}

/** URL params for these filters; anything at its default is left out. */
export function toSearchParams(f: LogFilters): URLSearchParams {
  const p = new URLSearchParams()
  if (f.search) p.set('search', f.search)
  if (f.types.length) p.set('types', f.types.join(','))
  if (f.startDate) p.set('startDate', f.startDate)
  if (f.endDate) p.set('endDate', f.endDate)
  if (f.deadline) p.set('deadline', f.deadline)
  if (f.openTodos) p.set('openTodos', '1')
  if (f.sortBy !== 'date') p.set('sortBy', f.sortBy)
  if (f.sortOrder !== 'desc') p.set('sortOrder', f.sortOrder)
  if (f.page !== 1) p.set('page', String(f.page))
  if (f.perPage !== 10) p.set('perPage', String(f.perPage))
  return p
}

/** The browser's local time in the same YYYY-MM-DDTHH:mm form deadlines are stored in. */
export function localNow(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** How many filters narrow the list; shown on the folded mobile "Filters" button. */
export function countActiveFilters(f: LogFilters): number {
  return (
    (f.search ? 1 : 0) +
    (f.types.length ? 1 : 0) +
    (f.startDate ? 1 : 0) +
    (f.endDate ? 1 : 0) +
    (f.deadline ? 1 : 0) +
    (f.openTodos ? 1 : 0) +
    (f.sortBy !== 'date' || f.sortOrder !== 'desc' ? 1 : 0)
  )
}

const LOCAL_NOW = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/

/** Reads the browser's `now` param; anything malformed is ignored (server time is used). */
export function parseNow(params: URLSearchParams): string | undefined {
  const now = params.get('now')
  return now && LOCAL_NOW.test(now) ? now : undefined
}

/** Maps URL filters to the DB query options for one user. */
export function toQueryOptions(f: LogFilters, userId: string, now?: string) {
  return {
    userId,
    searchTerm: f.search || undefined,
    selectedTypes: f.types.length ? f.types : undefined,
    startDate: f.startDate || undefined,
    endDate: f.endDate || undefined,
    deadline: f.deadline,
    openTodos: f.openTodos || undefined,
    now,
    sortBy: f.sortBy,
    sortOrder: f.sortOrder,
    limit: f.perPage,
    offset: (f.page - 1) * f.perPage,
  }
}
