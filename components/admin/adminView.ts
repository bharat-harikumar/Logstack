import type { AdminUserRow } from '@/lib/db/admin-users'
import type { ActivityAction } from '@/lib/db/activity'

export type UserFilter = 'all' | 'admin' | 'pending'

export function filterUsers(users: AdminUserRow[], query: string, filter: UserFilter): AdminUserRow[] {
  const q = query.trim().toLowerCase()
  return users.filter((user) => {
    if (filter === 'pending' && !user.mustChangePassword) return false
    if (filter === 'admin' && user.role !== 'admin') return false
    if (!q) return true
    return [user.email, user.name].some((value) => value?.toLowerCase().includes(q))
  })
}

export function userStats(users: AdminUserRow[]) {
  return {
    total: users.length,
    admins: users.filter((u) => u.role === 'admin').length,
    pending: users.filter((u) => u.mustChangePassword).length,
  }
}

export function initialsFor(email: string | null): string {
  if (!email) return '?'
  const name = email.split('@')[0]
  const parts = name.split(/[._-]+/).filter(Boolean)
  const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : name.replace(/[^a-z]/gi, '').slice(0, 2)
  return (letters || '?').toUpperCase()
}

const ACTIVITY_WORDS: Record<ActivityAction, string> = {
  signup: 'signed up',
  login: 'logged in',
  log_created: 'added a log',
  log_updated: 'edited a log',
  log_deleted: 'deleted a log',
  password_changed: 'changed password',
  password_reset_by_admin: 'password reset by admin',
}

export function describeActivity(action: ActivityAction, count?: number): string {
  if (action === 'log_deleted' && count && count > 1) return `deleted ${count} logs`
  return ACTIVITY_WORDS[action] ?? action
}
