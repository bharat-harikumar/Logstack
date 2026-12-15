import { describe, it, expect, beforeEach, vi } from 'vitest'
import { ObjectId } from 'mongodb'
import { hash } from 'bcryptjs'
import { resetDb } from './setup-mongo'
import { jsonRequest, insertUser, sessionFor } from './helpers'
import { getDb } from '@/lib/mongodb'

vi.mock('next-auth', async (orig) => ({ ...(await orig<typeof import('next-auth')>()), getServerSession: vi.fn() }))
const { getServerSession } = await import('next-auth')
const { authOptions } = await import('@/lib/auth')
const { listUsersForAdmin } = await import('@/lib/db/admin-users')
const usersRoute = await import('@/app/api/admin/users/route')
const resetRoute = await import('@/app/api/admin/users/[id]/reset-password/route')
const allowedRoute = await import('@/app/api/admin/allowed-emails/route')
const activityRoute = await import('@/app/api/admin/activity/route')

const params = (id: string) => ({ params: Promise.resolve({ id }) })

describe('admin API', () => {
  let adminId: string
  let userId: string
  beforeEach(async () => {
    await resetDb()
    adminId = await insertUser({ email: 'admin@example.com', role: 'admin' })
    userId = await insertUser({ email: 'user@example.com', passwordHash: await hash('OldPass123', 4), createdAt: new Date() })
  })

  it('every admin route: 401 logged out, 403 non-admin', async () => {
    const calls = [
      () => usersRoute.GET(),
      () => resetRoute.POST(jsonRequest('/x', 'POST'), params(userId)),
      () => allowedRoute.GET(),
      () => allowedRoute.POST(jsonRequest('/x', 'POST', { email: 'a@example.com' })),
      () => allowedRoute.DELETE(jsonRequest('/x?email=a@example.com', 'DELETE')),
      () => activityRoute.GET(jsonRequest('/x', 'GET')),
    ]
    for (const call of calls) {
      vi.mocked(getServerSession).mockResolvedValueOnce(null)
      expect((await call()).status).toBe(401)
      vi.mocked(getServerSession).mockResolvedValueOnce(sessionFor(userId))
      expect((await call()).status).toBe(403)
    }
  })

  it('listUsersForAdmin returns exactly the typed keys and counts only live logs', async () => {
    const db = await getDb()
    await db.collection('logs').insertMany([
      { userId: new ObjectId(userId), title: 'a', deletedAt: null },
      { userId: new ObjectId(userId), title: 'b', deletedAt: new Date() },
    ])
    const users = await listUsersForAdmin()
    const user = users.find((u) => u.email === 'user@example.com')!
    expect(Object.keys(user).sort()).toEqual(
      ['createdAt', 'email', 'id', 'lastLoginAt', 'logCount', 'mustChangePassword', 'name', 'role'].sort()
    )
    expect(user.logCount).toBe(1)
  })

  it('reset → temp password signs in and sets mustChangePassword', async () => {
    vi.mocked(getServerSession).mockResolvedValue(sessionFor(adminId, 'admin'))
    const res = await resetRoute.POST(jsonRequest('/x', 'POST'), params(userId))
    expect(res.status).toBe(200)
    const { tempPassword } = await res.json()
    const provider = authOptions.providers[0] as unknown as { options: { authorize: (c: unknown) => Promise<{ mustChangePassword: boolean }> } }
    const user = await provider.options.authorize({ email: 'user@example.com', password: tempPassword })
    expect(user.mustChangePassword).toBe(true)
    const doc = await (await getDb()).collection('users').findOne({ _id: new ObjectId(userId) })
    expect(doc?.sessionVersion).toBe(1)
  })

  it('admin resetting self → 400 USE_SETTINGS', async () => {
    vi.mocked(getServerSession).mockResolvedValue(sessionFor(adminId, 'admin'))
    const res = await resetRoute.POST(jsonRequest('/x', 'POST'), params(adminId))
    expect(res.status).toBe(400)
    expect((await res.json()).error).toBe('USE_SETTINGS')
  })

  it('allowed-emails: invalid email → 400, valid → listed', async () => {
    vi.mocked(getServerSession).mockResolvedValue(sessionFor(adminId, 'admin'))
    expect((await allowedRoute.POST(jsonRequest('/x', 'POST', { email: 'nope' }))).status).toBe(400)
    expect((await allowedRoute.POST(jsonRequest('/x', 'POST', { email: 'New@Example.com' }))).status).toBe(200)
    const { emails } = await (await allowedRoute.GET()).json()
    expect(emails.map((e: { email: string }) => e.email)).toEqual(['new@example.com'])
  })

  it('activity route pages with before', async () => {
    vi.mocked(getServerSession).mockResolvedValue(sessionFor(adminId, 'admin'))
    const db = await getDb()
    for (let i = 1; i <= 3; i++) await db.collection('activity').insertOne({ userId: new ObjectId(userId), action: 'login', at: new Date(2026, 11, i) })
    const body = await (await activityRoute.GET(jsonRequest('/x?limit=2', 'GET'))).json()
    expect(body.items).toHaveLength(2)
    const next = await (await activityRoute.GET(jsonRequest(`/x?limit=2&before=${encodeURIComponent(body.nextBefore)}`, 'GET'))).json()
    expect(next.items).toHaveLength(1)
  })
})
