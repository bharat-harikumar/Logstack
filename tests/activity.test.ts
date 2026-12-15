import { describe, it, expect, beforeEach } from 'vitest'
import { ObjectId } from 'mongodb'
import { resetDb } from './setup-mongo'
import { getDb } from '@/lib/mongodb'
import { recordActivity, listActivity } from '@/lib/db/activity'

describe('activity log', () => {
  beforeEach(resetDb)

  it('recordActivity stores only userId, action, at, count', async () => {
    const userId = new ObjectId().toString()
    await recordActivity(userId, 'log_deleted', 20)
    const doc = await (await getDb()).collection('activity').findOne({})
    expect(Object.keys(doc!).sort()).toEqual(['_id', 'action', 'at', 'count', 'userId'])
    expect(doc!.count).toBe(20)
  })

  it('listActivity pages newest first', async () => {
    const db = await getDb()
    const user = await db.collection('users').insertOne({ email: 'a@example.com' })
    const userId = user.insertedId.toString()
    for (const at of ['2026-12-01', '2026-12-02', '2026-12-03']) {
      await db.collection('activity').insertOne({ userId: user.insertedId, action: 'login', at: new Date(at) })
    }
    const first = await listActivity({ limit: 2 })
    expect(first.items.map((i) => i.at.slice(0, 10))).toEqual(['2026-12-03', '2026-12-02'])
    expect(first.items[0].email).toBe('a@example.com')
    expect(first.items[0].userId).toBe(userId)
    expect(first.nextBefore).not.toBeNull()
    const second = await listActivity({ limit: 2, before: new Date(first.nextBefore!) })
    expect(second.items).toHaveLength(1)
    expect(second.nextBefore).toBeNull()
  })

  it('recordActivity never throws for a bad user id', async () => {
    await expect(recordActivity('not-an-id', 'login')).resolves.toBeUndefined()
  })
})
