import { describe, it, expect, beforeEach } from 'vitest'
import { resetDb } from './setup-mongo'
import { jsonRequest, insertUser, activity } from './helpers'
import { addAllowedEmail, listAllowedEmails } from '@/lib/db/allowed-emails'
import { POST } from '@/app/api/auth/signup/route'

const body = (email: string) => ({ email, password: 'AuditPass123', confirmPassword: 'AuditPass123' })

describe('invite-only signup', () => {
  beforeEach(async () => {
    await resetDb()
    await insertUser({ email: 'owner@example.com' })
  })

  it("rejects an email that isn't invited", async () => {
    const res = await POST(jsonRequest('/api/auth/signup', 'POST', body('stranger@example.com')))
    expect(res.status).toBe(403)
    expect((await res.json()).error).toBe('NOT_INVITED')
  })

  it('accepts an invited email in any case and records signup', async () => {
    const owner = await insertUser({ email: 'admin@example.com' })
    await addAllowedEmail('invited@example.com', owner)
    const res = await POST(jsonRequest('/api/auth/signup', 'POST', body('Invited@Example.com')))
    expect(res.status).toBeLessThan(300)
    expect((await activity()).map((a) => a.action)).toEqual(['signup'])
  })

  it('a used invite leaves the pending list', async () => {
    const owner = await insertUser({ email: 'admin@example.com' })
    await addAllowedEmail('invited@example.com', owner)
    await POST(jsonRequest('/api/auth/signup', 'POST', body('invited@example.com')))
    expect(await listAllowedEmails()).toEqual([])
  })

  it('lets the very first user sign up when there are no users yet', async () => {
    await resetDb()
    const res = await POST(jsonRequest('/api/auth/signup', 'POST', body('first@example.com')))
    expect(res.status).toBeLessThan(300)
  })
})
