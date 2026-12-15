import { describe, it, expect } from 'vitest'
import { decideAccess } from '@/lib/access'

const temp = { role: 'user' as const, mustChangePassword: true }
const user = { role: 'user' as const, mustChangePassword: false }
const admin = { role: 'admin' as const, mustChangePassword: false }

describe('decideAccess', () => {
  it('blocks API data for a temp-password user', () => {
    expect(decideAccess('/api/logs', temp)).toBe('password-change-required-json')
  })
  it('sends a temp-password user to change-password from pages', () => {
    expect(decideAccess('/dashboard/logs', temp)).toBe('change-password')
  })
  it('lets a temp-password user reach the change-password page and API', () => {
    expect(decideAccess('/change-password', temp)).toBe('allow')
    expect(decideAccess('/api/auth/password', temp)).toBe('allow')
  })
  it('keeps non-admins out of admin pages', () => {
    expect(decideAccess('/dashboard/admin/users', user)).toBe('dashboard')
    expect(decideAccess('/dashboard/admin/users', admin)).toBe('allow')
  })
  it('sends logged-out page visits to login', () => {
    expect(decideAccess('/dashboard', null)).toBe('login')
    expect(decideAccess('/change-password', null)).toBe('login')
  })
  it('lets logged-out API calls through so the route answers 401', () => {
    expect(decideAccess('/api/logs', null)).toBe('allow')
  })
  it('allows public pages', () => {
    expect(decideAccess('/login', null)).toBe('allow')
  })
})
