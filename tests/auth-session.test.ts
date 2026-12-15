import { describe, it, expect, beforeEach, vi } from 'vitest'
import { ObjectId } from 'mongodb'
import type { JWT } from 'next-auth/jwt'
import { resetDb } from './setup-mongo'
import { getDb } from '@/lib/mongodb'

vi.mock('next-auth', async (orig) => ({ ...(await orig<typeof import('next-auth')>()), getServerSession: vi.fn() }))
const { getServerSession } = await import('next-auth')
const { authOptions, refreshTokenFromDb } = await import('@/lib/auth')
const { updatePassword } = await import('@/lib/db/users')
const { requireUser, requireAdmin } = await import('@/lib/admin-guard')

async function insertUser(fields: Record<string, unknown> = {}) {
  const { insertedId } = await (await getDb()).collection('users').insertOne({ email: 'u@example.com', ...fields })
  return insertedId.toString()
}
const token = (id: string, extra: Partial<JWT> = {}): JWT => ({ id, role: 'user', mustChangePassword: false, sessionVersion: 0, checkedAt: 0, ...extra })

describe('session refresh', () => {
  beforeEach(resetDb)

  it('refreshTokenFromDb returns null after an admin reset', async () => {
    const id = await insertUser({ sessionVersion: 1 })
    expect(await refreshTokenFromDb(token(id))).toBeNull()
  })

  it('refreshTokenFromDb returns null when the user is gone', async () => {
    expect(await refreshTokenFromDb(token(new ObjectId().toString()))).toBeNull()
  })

  it('refreshTokenFromDb copies role and mustChangePassword', async () => {
    const id = await insertUser({ role: 'admin', mustChangePassword: true })
    const t = await refreshTokenFromDb(token(id))
    expect(t?.role).toBe('admin')
    expect(t?.mustChangePassword).toBe(true)
    expect(t?.checkedAt).toBeGreaterThan(0)
  })

  it('refreshTokenFromDb ignores client update data', async () => {
    const id = await insertUser()
    const jwt = authOptions.callbacks!.jwt!
    const t = await jwt({ token: token(id), trigger: 'update', session: { role: 'admin', mustChangePassword: false } } as never)
    expect(t.role).toBe('user')
  })

  it('updatePassword clears mustChangePassword and keeps sessionVersion', async () => {
    const id = await insertUser({ mustChangePassword: true, sessionVersion: 2 })
    await updatePassword(id, 'hash')
    const doc = await (await getDb()).collection('users').findOne({ _id: new ObjectId(id) })
    expect(doc?.mustChangePassword).toBe(false)
    expect(doc?.sessionVersion).toBe(2)
  })
})

describe('route guards', () => {
  it('requireUser: 401 logged out, 403 with mustChangePassword', async () => {
    vi.mocked(getServerSession).mockResolvedValueOnce(null)
    const out = await requireUser()
    expect('response' in out && out.response.status).toBe(401)
    vi.mocked(getServerSession).mockResolvedValueOnce({ user: { id: 'x', role: 'user', mustChangePassword: true }, expires: '' })
    const temp = await requireUser()
    expect('response' in temp && temp.response.status).toBe(403)
    expect('response' in temp && (await temp.response.json()).error).toBe('PASSWORD_CHANGE_REQUIRED')
  })

  it('requireAdmin: 403 for a normal user, session for an admin', async () => {
    vi.mocked(getServerSession).mockResolvedValueOnce({ user: { id: 'x', role: 'user', mustChangePassword: false }, expires: '' })
    const u = await requireAdmin()
    expect('response' in u && u.response.status).toBe(403)
    vi.mocked(getServerSession).mockResolvedValueOnce({ user: { id: 'x', role: 'admin', mustChangePassword: false }, expires: '' })
    expect('session' in (await requireAdmin())).toBe(true)
  })
})

describe('jwt callback refresh', () => {
  beforeEach(resetDb)
  const stale = (id: string, extra: Partial<JWT> = {}) => token(id, { checkedAt: Date.now() - 10 * 60_000, ...extra })

  it('signs out (throws) when an admin reset bumped sessionVersion', async () => {
    const id = await insertUser({ sessionVersion: 1 })
    await expect(authOptions.callbacks!.jwt!({ token: stale(id) } as never)).rejects.toThrow('SESSION_REVOKED')
  })

  it('keeps the session when the DB is briefly unreachable', async () => {
    const id = await insertUser()
    const { Collection } = await import('mongodb')
    vi.spyOn(Collection.prototype, 'findOne').mockRejectedValueOnce(new Error('connection reset'))
    const t = await authOptions.callbacks!.jwt!({ token: stale(id) } as never)
    expect(t.id).toBe(id)
    vi.restoreAllMocks()
  })
})
