import { describe, it, expect, beforeEach, vi } from 'vitest'
import { resetDb } from './setup-mongo'
import { jsonRequest, insertUser, sessionFor } from './helpers'
import { createLog } from '@/lib/db/logs'

vi.mock('next-auth', async (orig) => ({ ...(await orig<typeof import('next-auth')>()), getServerSession: vi.fn() }))
const { getServerSession } = await import('next-auth')
const { GET } = await import('@/app/api/logs/route')

describe('GET /api/logs', () => {
  beforeEach(async () => {
    await resetDb()
  })

  it('applies URL filters, the browser now, and paging', async () => {
    const userId = await insertUser()
    vi.mocked(getServerSession).mockResolvedValue(sessionFor(userId))
    await createLog({ userId, date: '2026-12-10', entryType: 'win', title: 'C++ late', deadline: '2026-12-15T09:00' })
    await createLog({ userId, date: '2026-12-11', entryType: 'win', title: 'C++ fine', deadline: '2026-12-15T11:00' })
    for (let i = 0; i < 12; i++) await createLog({ userId, date: '2026-12-01', entryType: 'learning', title: `n${i}` })

    const res = await GET(jsonRequest('/api/logs?search=c%2B%2B&deadline=overdue&now=2026-12-15T10:00', 'GET'))
    const body = await res.json()
    expect(body.logs.map((l: { title: string }) => l.title)).toEqual(['C++ late'])

    const page2 = await (await GET(jsonRequest('/api/logs?types=learning&page=2', 'GET'))).json()
    expect(page2.total).toBe(12)
    expect(page2.logs).toHaveLength(2)
  })
})
