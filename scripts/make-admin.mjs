/**
 * Gives a user the super admin role.
 *
 * Usage: node scripts/make-admin.mjs <email>
 */
import { MongoClient } from 'mongodb'
import { readFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function loadEnv() {
  const env = {}
  for (const line of readFileSync(resolve(ROOT, '.env.local'), 'utf8').split('\n')) {
    const match = line.match(/^([^#=]+)=(.*)$/)
    if (match) env[match[1].trim()] = match[2].trim()
  }
  return env
}

const email = process.argv[2]?.trim().toLowerCase()
if (!email) {
  console.error('Usage: node scripts/make-admin.mjs <email>')
  process.exit(1)
}

const env = { ...loadEnv(), ...process.env }
const client = new MongoClient(env.MONGODB_URI)
try {
  await client.connect()
  const result = await client.db(env.MONGODB_DB).collection('users').updateOne({ email }, { $set: { role: 'admin' } })
  console.log(`matched ${result.matchedCount}`)
  if (result.matchedCount === 0) process.exitCode = 1
} finally {
  await client.close()
}
