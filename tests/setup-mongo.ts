import { inject, afterAll } from 'vitest'
import { MongoClient } from 'mongodb'

process.env.MONGODB_URI = inject('mongoUri')
process.env.MONGODB_DB = 'logstack_test'

/** Empties every collection in the test database; indexes stay, like in production. */
export async function resetDb() {
  const client = await new MongoClient(process.env.MONGODB_URI!).connect()
  try {
    const db = client.db(process.env.MONGODB_DB)
    for (const c of await db.listCollections({}, { nameOnly: true }).toArray()) {
      await db.collection(c.name).deleteMany({})
    }
  } finally {
    await client.close()
  }
}

afterAll(async () => {
  const cached = globalThis._mongoClientPromise
  globalThis._mongoClientPromise = undefined
  if (cached) await (await cached.catch(() => null))?.close()
})
