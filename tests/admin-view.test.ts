import { describe, it, expect } from 'vitest'
import { filterUsers, initialsFor, userStats, describeActivity } from '@/components/admin/adminView'
import type { AdminUserRow } from '@/lib/db/admin-users'

const row = (email: string, extra: Partial<AdminUserRow> = {}): AdminUserRow => ({
  id: email, email, name: null, role: 'user', createdAt: '', lastLoginAt: null, logCount: 0, mustChangePassword: false, ...extra,
})

describe('admin view helpers', () => {
  const users = [row('owner@example.com', { role: 'admin' }), row('anu.k@example.com', { mustChangePassword: true })]

  it('filterUsers by text, admin role and pending', () => {
    expect(filterUsers(users, 'ANU', 'all').map((u) => u.email)).toEqual(['anu.k@example.com'])
    expect(filterUsers(users, '', 'admin').map((u) => u.email)).toEqual(['owner@example.com'])
    expect(filterUsers(users, '', 'pending').map((u) => u.email)).toEqual(['anu.k@example.com'])
  })

  it('userStats counts accounts, admins and pending', () => {
    expect(userStats(users)).toEqual({ total: 2, admins: 1, pending: 1 })
  })

  it('initialsFor uses name parts of the email', () => {
    expect(initialsFor('anu.k@example.com')).toBe('AK')
    expect(initialsFor('owner@example.com')).toBe('OW')
  })

  it('describeActivity words each action', () => {
    expect(describeActivity('signup')).toBe('signed up')
    expect(describeActivity('login')).toBe('logged in')
    expect(describeActivity('log_created')).toBe('added a log')
    expect(describeActivity('log_updated')).toBe('edited a log')
    expect(describeActivity('log_deleted')).toBe('deleted a log')
    expect(describeActivity('log_deleted', 3)).toBe('deleted 3 logs')
    expect(describeActivity('password_changed')).toBe('changed password')
    expect(describeActivity('password_reset_by_admin')).toBe('password reset by admin')
  })
})
