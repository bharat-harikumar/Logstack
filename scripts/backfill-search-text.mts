/**
 * Sets searchText on logs saved before search used it. Safe to re-run.
 *
 * Usage: node scripts/backfill-search-text.mts
 * Reads MONGODB_URI / MONGODB_DB from the environment or .env.local.
 */
import { MongoClient, type AnyBulkWriteOperation, type Document } from 'mongodb'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { buildSearchText } from '../lib/text.ts'

function loadEnv(): Record<string, string> {
  const env: Record<string, string> = {}
  try {
    for (const line of readFileSync(resolve(import.meta.dirname, '..', '.env.local'), 'utf8').split('\n')) {
      const match = line.match(/^([^#=]+)=(.*)$/)
      if (match) env[match[1].trim()] = match[2].trim()
    }
  } catch {
    // no .env.local: rely on the environment
  }
  return env
}

const env = { ...loadEnv(), ...process.env }
const client = new MongoClient(env.MONGODB_URI!)
try {
  await client.connect()
  const logs = client.db(env.MONGODB_DB).collection('logs')
  const ops: AnyBulkWriteOperation<Document>[] = []
  for await (const doc of logs.find({ searchText: { $exists: false } }, { projection: { title: 1, description: 1, todos: 1 } })) {
    ops.push({ updateOne: { filter: { _id: doc._id }, update: { $set: { searchText: buildSearchText(doc as never) } } } })
  }
  if (ops.length) await logs.bulkWrite(ops)
  console.log(`updated ${ops.length} logs`)
} finally {
  await client.close()
}
