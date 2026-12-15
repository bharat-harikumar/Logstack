import { describe, it, expect, beforeEach, vi } from 'vitest'
import { ObjectId } from 'mongodb'
import { resetDb } from './setup-mongo'
import { jsonRequest, insertUser, sessionFor } from './helpers'
import { getDb } from '@/lib/mongodb'
import { createLog } from '@/lib/db/logs'

vi.mock('next-auth', async (orig) => ({ ...(await orig<typeof import('next-auth')>()), getServerSession: vi.fn() }))
const { getServerSession } = await import('next-auth')
const { POST } = await import('@/app/api/logs/export/route')

describe('POST /api/logs/export', () => {
  let userA: string
  beforeEach(async () => {
    await resetDb()
    userA = await insertUser({ email: 'a@example.com' })
    vi.mocked(getServerSession).mockResolvedValue(sessionFor(userA))
  })

  it('returns all 37 matching logs, not one page of the list', async () => {
    for (let i = 0; i < 37; i++) await createLog({ userId: userA, date: '2026-12-01', entryType: 'win', title: `w${i}` })
    await createLog({ userId: userA, date: '2026-12-01', entryType: 'learning', title: 'other' })
    const body = await (await POST(jsonRequest('/x', 'POST', { query: 'types=win' }))).json()
    expect(body.logs).toHaveLength(37)
    expect(body.total).toBe(37)
    expect(body.capped).toBe(false)
  })

  it('returns one page at a time with offset', async () => {
    const docs = Array.from({ length: 1200 }, (_, i) => ({ userId: new ObjectId(userA), date: '2026-12-01', entryType: 'win', title: `t${i}`, todos: null, description: null, deadline: null, deletedAt: null, createdAt: new Date(), updatedAt: new Date() }))
    await (await getDb()).collection('logs').insertMany(docs)
    const first = await (await POST(jsonRequest('/x', 'POST', { query: '' }))).json()
    expect(first.logs).toHaveLength(500)
    expect(first.total).toBe(1200)
    const last = await (await POST(jsonRequest('/x', 'POST', { query: '', offset: 1000 }))).json()
    expect(last.logs).toHaveLength(200)
  })

  it('caps at 5000 and says so', async () => {
    const docs = Array.from({ length: 5001 }, (_, i) => ({ userId: new ObjectId(userA), date: '2026-12-01', entryType: 'win', title: `t${i}`, todos: null, description: null, deadline: null, deletedAt: null, createdAt: new Date(), updatedAt: new Date() }))
    await (await getDb()).collection('logs').insertMany(docs)
    const body = await (await POST(jsonRequest('/x', 'POST', { query: '', offset: 4500 }))).json()
    expect(body.logs).toHaveLength(500)
    expect(body.total).toBe(5001)
    expect(body.capped).toBe(true)
    const beyond = await (await POST(jsonRequest('/x', 'POST', { query: '', offset: 5000 }))).json()
    expect(beyond.logs).toHaveLength(0)
  })

  it("ids from another user's logs return none of them", async () => {
    const userB = await insertUser({ email: 'b@example.com' })
    const theirs = await createLog({ userId: userB, date: '2026-12-01', entryType: 'win', title: 'theirs' })
    const mine = await createLog({ userId: userA, date: '2026-12-01', entryType: 'win', title: 'mine' })
    const body = await (await POST(jsonRequest('/x', 'POST', { query: '', ids: [theirs.id, mine.id] }))).json()
    expect(body.logs.map((l: { title: string }) => l.title)).toEqual(['mine'])
  })

  it('re-sanitizes description HTML and adds plain text', async () => {
    await (await getDb()).collection('logs').insertOne({ userId: new ObjectId(userA), date: '2026-12-01', entryType: 'win', title: 'old', todos: null, description: '<p>x<script>alert(1)</script></p>', deadline: null, deletedAt: null, createdAt: new Date(), updatedAt: new Date() })
    const [l] = (await (await POST(jsonRequest('/x', 'POST', { query: '' }))).json()).logs
    expect(l.description).toBe('<p>x</p>')
    expect(l.description_text).toBe('x')
  })

  it('rejects too many ids and bad bodies with 400', async () => {
    expect((await POST(jsonRequest('/x', 'POST', { query: '', ids: Array.from({ length: 5001 }, () => 'a') }))).status).toBe(400)
    expect((await POST(jsonRequest('/x', 'POST', 'nope'))).status).toBe(400)
  })
})
