import { it, expect } from 'vitest'
import { countActiveFilters, DEFAULT_FILTERS } from '@/lib/log-filters'

it('counts each applied filter once, ignoring paging and default sort', () => {
  expect(countActiveFilters(DEFAULT_FILTERS)).toBe(0)
  expect(countActiveFilters({ ...DEFAULT_FILTERS, page: 3, perPage: 50 })).toBe(0)
  expect(
    countActiveFilters({ ...DEFAULT_FILTERS, search: 'x', types: ['win', 'learning'], startDate: '2026-12-01', deadline: 'overdue', openTodos: true, sortBy: 'title' })
  ).toBe(6)
})
