import { it, expect } from 'vitest'
import { isNavActive } from '@/lib/nav'

it('highlights exactly one tab per page', () => {
  const tabs = ['/dashboard', '/dashboard/logs', '/dashboard/admin/users']
  const active = (path: string) => tabs.filter((href) => isNavActive(path, href))
  expect(active('/dashboard')).toEqual(['/dashboard'])
  expect(active('/dashboard/logs')).toEqual(['/dashboard/logs'])
  expect(active('/dashboard/logs/abc/edit')).toEqual(['/dashboard/logs'])
  expect(active('/dashboard/admin/users')).toEqual(['/dashboard/admin/users'])
  expect(active('/dashboard/admin/activity')).toEqual(['/dashboard/admin/users'])
  expect(active('/dashboard/settings')).toEqual([])
})
