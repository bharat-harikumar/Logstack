import { inject, afterAll } from 'vitest'
import { MongoClient } from 'mongodb'

process.env.MONGODB_URI = inject('mongoUri')
process.env.MONGODB_DB = 'logstack_test'

/** Drops every collection in the test database. */
export async function resetDb() {
  const client = await new MongoClient(process.env.MONGODB_URI!).connect()
  try {
    await client.db(process.env.MONGODB_DB).dropDatabase()
  } finally {
    await client.close()
  }
}

afterAll(async () => {
  const cached = globalThis._mongoClientPromise
  globalThis._mongoClientPromise = undefined
  if (cached) await (await cached.catch(() => null))?.close()
})
