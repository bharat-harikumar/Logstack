import { describe, it, expect, beforeEach, vi } from 'vitest'
import { MongoClient } from 'mongodb'
import { resetDb } from './setup-mongo'

async function freshModule(nodeEnv: string) {
  vi.resetModules()
  vi.stubEnv('NODE_ENV', nodeEnv)
  globalThis._mongoClientPromise = undefined
  return import('@/lib/mongodb')
}

describe('mongodb client', () => {
  beforeEach(async () => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    await resetDb()
  })

  it('reuses one client in production', async () => {
    const mod = await freshModule('production')
    const a = await mod.default
    const b = await mod.default
    expect(a).toBe(b)
  })

  it('retries after a failed connect', async () => {
    const mod = await freshModule('production')
    vi.spyOn(MongoClient.prototype, 'connect').mockRejectedValueOnce(new Error('down'))
    await expect(mod.default).rejects.toThrow('down')
    const client = await mod.default
    expect(client).toBeInstanceOf(MongoClient)
  })

  it('creates log, activity TTL and allowedEmails unique indexes', async () => {
    const mod = await freshModule('production')
    const db = await mod.getDb()
    await mod.ensureIndexes(db)
    const activity = await db.collection('activity').indexes()
    expect(activity.some((i) => i.expireAfterSeconds === 7776000)).toBe(true)
    const allowed = await db.collection('allowedEmails').indexes()
    expect(allowed.some((i) => i.unique === true && 'email' in i.key)).toBe(true)
    const logs = await db.collection('logs').indexes()
    expect(logs.some((i) => JSON.stringify(i.key) === JSON.stringify({ userId: 1, deletedAt: 1, date: -1 }))).toBe(true)
  })
})
