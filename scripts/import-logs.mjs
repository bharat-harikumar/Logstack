/**
 * Import logs from Supabase SQL dump into MongoDB.
 *
 * Usage:
 *   node scripts/import-logs.mjs [--dry-run] [--email <email>]
 *
 * Options:
 *   --dry-run   Parse and print the first 5 records without inserting
 *   --email     Override the user email to look up (default: auto-detect from SQL)
 */

import { MongoClient } from 'mongodb'
import { readFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')

// --- Load env ---
function loadEnv() {
  const envPath = resolve(ROOT, '.env.local')
  const lines = readFileSync(envPath, 'utf8').split('\n')
  const env = {}
  for (const line of lines) {
    const match = line.match(/^([^#=]+)=(.*)$/)
    if (match) env[match[1].trim()] = match[2].trim()
  }
  return env
}

// --- Parse SQL VALUES rows ---
// Each INSERT row in the dump is a single VALUES(...) tuple.
// We extract each tuple and parse it field by field.
function parseSqlFile(sqlPath) {
  const sql = readFileSync(sqlPath, 'utf8')

  // Columns in the SQL: id, user_id, date, entry_type, title, todos, description, deadline, deleted_at, created_at, updated_at, user_email
  const COLUMNS = ['id', 'user_id', 'date', 'entry_type', 'title', 'todos', 'description', 'deadline', 'deleted_at', 'created_at', 'updated_at', 'user_email']

  // Split by tuples: find each (...)  — values are separated by ), ( between tuples
  // The file may have multiple INSERT statements or one large one; we extract all value tuples.
  const records = []

  // Grab the raw values block between the first ( and the final );
  // We'll tokenize character by character to handle nested parens in string values.
  let i = 0
  while (i < sql.length) {
    // Find start of a VALUES tuple
    if (sql[i] === '(') {
      const { fields, end } = parseTuple(sql, i)
      if (fields.length === COLUMNS.length) {
        const record = {}
        COLUMNS.forEach((col, idx) => { record[col] = fields[idx] })
        records.push(record)
      }
      i = end
    } else {
      i++
    }
  }

  return records
}

/**
 * Parse a single SQL tuple starting at position `start` (the opening paren).
 * Returns { fields: string[], end: number } where end is the index after the closing paren.
 */
function parseTuple(sql, start) {
  const fields = []
  let i = start + 1 // skip opening (
  let depth = 0

  while (i < sql.length) {
    const ch = sql[i]

    if (ch === "'" ) {
      // Parse a quoted string, handling '' escapes
      let str = ''
      i++ // skip opening quote
      while (i < sql.length) {
        if (sql[i] === "'" && sql[i + 1] === "'") {
          str += "'"
          i += 2
        } else if (sql[i] === "'") {
          i++ // skip closing quote
          break
        } else {
          str += sql[i]
          i++
        }
      }
      fields.push(str)
      // After the string, skip whitespace then expect , or )
      while (i < sql.length && (sql[i] === ' ' || sql[i] === '\n' || sql[i] === '\r')) i++
      if (sql[i] === ',') i++ // consume comma
    } else if (sql.slice(i, i + 4).toLowerCase() === 'null') {
      fields.push(null)
      i += 4
      while (i < sql.length && (sql[i] === ' ' || sql[i] === '\n' || sql[i] === '\r')) i++
      if (sql[i] === ',') i++
    } else if (ch === ')' && depth === 0) {
      // End of this tuple
      i++ // skip closing )
      break
    } else if (ch === '(') {
      depth++
      i++
    } else if (ch === ')') {
      depth--
      i++
    } else if (ch === ',' || ch === ' ' || ch === '\n' || ch === '\r' || ch === '\t') {
      i++
    } else {
      // Unquoted literal (number, boolean, etc.)
      let token = ''
      while (i < sql.length && sql[i] !== ',' && sql[i] !== ')' && sql[i] !== '\n') {
        token += sql[i]
        i++
      }
      fields.push(token.trim() || null)
      while (i < sql.length && (sql[i] === ' ' || sql[i] === '\n' || sql[i] === '\r')) i++
      if (sql[i] === ',') i++
    }
  }

  return { fields, end: i }
}

function toDate(val) {
  if (!val) return null
  return new Date(val)
}

async function main() {
  const args = process.argv.slice(2)
  const dryRun = args.includes('--dry-run')
  const emailArg = args.includes('--email') ? args[args.indexOf('--email') + 1] : null

  const env = loadEnv()
  const MONGODB_URI = env.MONGODB_URI
  const MONGODB_DB = env.MONGODB_DB

  if (!MONGODB_URI || !MONGODB_DB) {
    console.error('Missing MONGODB_URI or MONGODB_DB in .env.local')
    process.exit(1)
  }

  const sqlPath = resolve(ROOT, 'logs_rows.sql')
  console.log(`Parsing ${sqlPath} ...`)
  const records = parseSqlFile(sqlPath)
  console.log(`Found ${records.length} records in SQL file.`)

  if (records.length === 0) {
    console.error('No records parsed. Check the SQL file format.')
    process.exit(1)
  }

  // Drop any header-like row where id contains quotes (column name artifact)
  const dataRecords = records.filter(r => r.id && !r.id.includes('"'))
  console.log(`Valid data records: ${dataRecords.length} (skipped ${records.length - dataRecords.length} header rows)`)
  records.length = 0
  records.push(...dataRecords)

  // Determine user email
  const userEmail = emailArg || records[0].user_email
  if (!userEmail) {
    console.error('Could not determine user email from SQL data. Use --email flag.')
    process.exit(1)
  }
  console.log(`Looking up user with email: ${userEmail}`)

  if (dryRun) {
    console.log('\n--- DRY RUN: first 5 parsed records ---')
    records.slice(0, 5).forEach((r, i) => console.log(`[${i}]`, JSON.stringify(r, null, 2)))
    console.log('\nDry run complete. No data was inserted.')
    return
  }

  const client = new MongoClient(MONGODB_URI)
  try {
    await client.connect()
    const db = client.db(MONGODB_DB)

    // Find the MongoDB user by email
    const usersCollection = db.collection('users')
    const user = await usersCollection.findOne({ email: userEmail })
    if (!user) {
      console.error(`User with email "${userEmail}" not found in MongoDB. Make sure you have signed up first.`)
      process.exit(1)
    }
    const mongoUserId = user._id
    console.log(`Found user: ${user.email} → MongoDB _id: ${mongoUserId}`)

    const logsCollection = db.collection('logs')

    // Check existing count
    const existingCount = await logsCollection.countDocuments({ userId: mongoUserId, deletedAt: null })
    console.log(`Existing logs in MongoDB for this user: ${existingCount}`)

    // Build documents
    const docs = records
      .filter(r => !r.deleted_at) // skip already-deleted rows
      .map(r => ({
        userId: mongoUserId,
        date: r.date,
        entryType: r.entry_type,
        title: r.title || '',
        todos: r.todos ? JSON.parse(r.todos) : null,
        description: r.description || null,
        deadline: r.deadline || null,
        deletedAt: null,
        createdAt: toDate(r.created_at) || new Date(),
        updatedAt: toDate(r.updated_at) || new Date(),
      }))

    console.log(`Inserting ${docs.length} logs (skipped ${records.length - docs.length} deleted records)...`)

    const result = await logsCollection.insertMany(docs, { ordered: false })
    console.log(`✓ Successfully inserted ${result.insertedCount} logs into MongoDB.`)
  } finally {
    await client.close()
  }
}

main().catch(err => {
  console.error('Import failed:', err)
  process.exit(1)
})
