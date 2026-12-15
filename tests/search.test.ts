import { describe, it, expect, beforeEach, vi } from 'vitest'
import { resetDb } from './setup-mongo'
import { jsonRequest, insertUser, sessionFor } from './helpers'
import { createLog } from '@/lib/db/logs'

vi.mock('next-auth', async (orig) => ({ ...(await orig<typeof import('next-auth')>()), getServerSession: vi.fn() }))
const { getServerSession } = await import('next-auth')
const { searchLogs } = await import('@/lib/db/logs')
const { GET } = await import('@/app/api/search/route')

describe('global search', () => {
  let userA: string
  let userB: string
  beforeEach(async () => {
    await resetDb()
    userA = await insertUser({ email: 'a@example.com' })
    userB = await insertUser({ email: 'b@example.com' })
  })

  it('searchLogs finds a word inside a todo and returns a snippet', async () => {
    await createLog({ userId: userA, date: '2026-12-10', entryType: 'win', title: 'Weekly', todos: [{ text: 'call the vendor about invoices', done: false }] })
    const hits = await searchLogs(userA, 'vendor', 8)
    expect(hits).toHaveLength(1)
    expect(hits[0].title).toBe('Weekly')
    expect(hits[0].snippet).toContain('vendor')
  })

  it('exact title matches come first, then newest', async () => {
    await createLog({ userId: userA, date: '2026-12-12', entryType: 'win', title: 'Notes', description: '<p>deploy went fine</p>' })
    await createLog({ userId: userA, date: '2026-12-01', entryType: 'win', title: 'Deploy' })
    const hits = await searchLogs(userA, 'deploy', 8)
    expect(hits.map((h) => h.title)).toEqual(['Deploy', 'Notes'])
  })

  it("searchLogs never returns another user's log", async () => {
    await createLog({ userId: userB, date: '2026-12-10', entryType: 'win', title: 'secret plan' })
    expect(await searchLogs(userA, 'secret', 8)).toEqual([])
  })

  it('GET /api/search: empty q → 400, logged out → 401, "(" → 200', async () => {
    vi.mocked(getServerSession).mockResolvedValueOnce(null)
    expect((await GET(jsonRequest('/api/search?q=x', 'GET'))).status).toBe(401)
    vi.mocked(getServerSession).mockResolvedValue(sessionFor(userA))
    expect((await GET(jsonRequest('/api/search?q=%20', 'GET'))).status).toBe(400)
    const res = await GET(jsonRequest('/api/search?q=(', 'GET'))
    expect(res.status).toBe(200)
    expect(Array.isArray((await res.json()).hits)).toBe(true)
  })
})
