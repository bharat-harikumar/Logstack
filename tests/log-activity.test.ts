import { describe, it, expect, beforeEach, vi } from 'vitest'
import { resetDb } from './setup-mongo'
import { jsonRequest, insertUser, sessionFor, activity } from './helpers'

vi.mock('next-auth', async (orig) => ({ ...(await orig<typeof import('next-auth')>()), getServerSession: vi.fn() }))
const { getServerSession } = await import('next-auth')
const logsRoute = await import('@/app/api/logs/route')
const logRoute = await import('@/app/api/logs/[id]/route')

const newLog = { date: '2026-12-15', entry_type: 'daily_work', title: 'Secret title' }

describe('log activity events', () => {
  let userId: string
  beforeEach(async () => {
    await resetDb()
    userId = await insertUser()
    vi.mocked(getServerSession).mockResolvedValue(sessionFor(userId))
  })

  it('creating a log records log_created with no title field', async () => {
    const res = await logsRoute.POST(jsonRequest('/api/logs', 'POST', newLog))
    expect(res.status).toBe(201)
    const [event] = await activity()
    expect(event.action).toBe('log_created')
    expect(JSON.stringify(event)).not.toContain('Secret title')
  })

  it('editing and deleting a log record log_updated and log_deleted', async () => {
    const log = await (await logsRoute.POST(jsonRequest('/api/logs', 'POST', newLog))).json()
    const params = { params: Promise.resolve({ id: log.id }) }
    expect((await logRoute.PATCH(jsonRequest(`/api/logs/${log.id}`, 'PATCH', { title: 'New' }), params)).status).toBe(200)
    expect((await logRoute.DELETE(jsonRequest(`/api/logs/${log.id}`, 'DELETE'), params)).status).toBe(200)
    expect((await activity()).map((a) => a.action)).toEqual(['log_created', 'log_updated', 'log_deleted'])
  })

  it('bulk delete of 20 logs records one log_deleted with count 20', async () => {
    const ids: string[] = []
    for (let i = 0; i < 20; i++) ids.push((await (await logsRoute.POST(jsonRequest('/api/logs', 'POST', newLog))).json()).id)
    const res = await logsRoute.DELETE(jsonRequest('/api/logs', 'DELETE', { ids }))
    expect(res.status).toBe(200)
    const deletes = (await activity()).filter((a) => a.action === 'log_deleted')
    expect(deletes).toHaveLength(1)
    expect(deletes[0].count).toBe(20)
  })
})
