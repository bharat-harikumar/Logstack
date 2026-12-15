import { describe, it, expect, beforeEach } from 'vitest'
import { ObjectId } from 'mongodb'
import { resetDb } from './setup-mongo'
import { isEmailAllowed, addAllowedEmail, removeAllowedEmail, listAllowedEmails } from '@/lib/db/allowed-emails'

const admin = new ObjectId().toString()

describe('allowed emails', () => {
  beforeEach(resetDb)

  it('isEmailAllowed is case- and space-insensitive', async () => {
    await addAllowedEmail('invited@example.com', admin)
    expect(await isEmailAllowed(' Invited@Example.com ')).toBe(true)
    expect(await isEmailAllowed('other@example.com')).toBe(false)
  })

  it("addAllowedEmail twice returns 'exists'", async () => {
    expect(await addAllowedEmail('x@example.com', admin)).toBe('added')
    expect(await addAllowedEmail('X@example.com', admin)).toBe('exists')
  })

  it('removeAllowedEmail and listAllowedEmails', async () => {
    await addAllowedEmail('a@example.com', admin)
    await addAllowedEmail('b@example.com', admin)
    expect(await removeAllowedEmail('A@example.com')).toBe(true)
    expect((await listAllowedEmails()).map((e) => e.email)).toEqual(['b@example.com'])
  })
})
