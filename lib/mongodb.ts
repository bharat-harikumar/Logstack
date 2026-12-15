import { Db, MongoClient, MongoClientOptions } from 'mongodb'

declare global {
  // eslint-disable-next-line no-var
  var _mongoClientPromise: Promise<MongoClient> | undefined
}

const options: MongoClientOptions = {
  maxPoolSize: 10,
  minPoolSize: 1,
}

function getClientPromise(): Promise<MongoClient> {
  // One client per server process in every environment: serverless instances
  // reuse it across requests instead of opening a new pool each time.
  if (!global._mongoClientPromise) {
    const uri = process.env.MONGODB_URI
    if (!uri) {
      throw new Error('Please add your MONGODB_URI to .env.local')
    }
    const pending = new MongoClient(uri, options).connect()
    // A failed connect must not stay cached, or every later request fails too.
    pending.catch(() => {
      if (global._mongoClientPromise === pending) global._mongoClientPromise = undefined
    })
    global._mongoClientPromise = pending
  }
  return global._mongoClientPromise
}

// Thenable that defers MongoDB connection until first awaited.
// This prevents build-time errors when env vars are not available.
const clientPromise: Promise<MongoClient> = {
  then(onfulfilled, onrejected) {
    return getClientPromise().then(onfulfilled, onrejected)
  },
  catch(onrejected) {
    return getClientPromise().catch(onrejected)
  },
  finally(onfinally) {
    return getClientPromise().finally(onfinally)
  },
  [Symbol.toStringTag]: 'MongoClientPromise',
} as Promise<MongoClient>

const ACTIVITY_TTL_SECONDS = 90 * 24 * 60 * 60

/** Creates the indexes the app's queries rely on. Safe to run repeatedly. */
export async function ensureIndexes(db: Db): Promise<void> {
  await Promise.all([
    db.collection('logs').createIndex({ userId: 1, deletedAt: 1, date: -1 }),
    db.collection('logs').createIndex({ userId: 1, deletedAt: 1, updatedAt: -1 }),
    db.collection('activity').createIndex({ at: 1 }, { expireAfterSeconds: ACTIVITY_TTL_SECONDS }),
    db.collection('allowedEmails').createIndex({ email: 1 }, { unique: true }),
  ])
}

let indexesReady: Promise<void> | null = null

export async function getDb() {
  const client = await clientPromise
  const dbName = process.env.MONGODB_DB
  if (!dbName) {
    throw new Error('Please add your MONGODB_DB to .env.local')
  }
  const db = client.db(dbName)
  if (!indexesReady) {
    indexesReady = ensureIndexes(db).catch((error) => {
      indexesReady = null
      console.error('Failed to create indexes:', error)
    })
  }
  await indexesReady
  return db
}

export async function getLogsCollection() {
  const db = await getDb()
  return db.collection('logs')
}

export async function getUsersCollection() {
  const db = await getDb()
  return db.collection('users')
}

export default clientPromise
