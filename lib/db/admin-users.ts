import { ObjectId } from 'mongodb'
import { hash } from 'bcryptjs'
import { getDb } from '@/lib/mongodb'
import { generateTempPassword } from '@/lib/temp-password'
import { recordActivity } from '@/lib/db/activity'

export interface AdminUserRow {
  id: string
  email: string
  name: string | null
  role: 'admin' | 'user'
  createdAt: string
  lastLoginAt: string | null
  logCount: number
  mustChangePassword: boolean
}

/** Every user with account facts and a count of live logs. Never reads log content. */
export async function listUsersForAdmin(): Promise<AdminUserRow[]> {
  const docs = await (await getDb())
    .collection('users')
    .aggregate([
      { $sort: { createdAt: 1 } },
      {
        $lookup: {
          from: 'logs',
          let: { uid: '$_id' },
          pipeline: [{ $match: { $expr: { $eq: ['$userId', '$$uid'] }, deletedAt: null } }, { $count: 'n' }],
          as: 'logs',
        },
      },
    ])
    .toArray()

  return docs.map((d) => ({
    id: d._id.toString(),
    email: d.email as string,
    name: (d.name ?? d.fullName ?? null) as string | null,
    role: d.role === 'admin' ? 'admin' : 'user',
    createdAt: d.createdAt ? (d.createdAt as Date).toISOString() : d._id.getTimestamp().toISOString(),
    lastLoginAt: d.lastLoginAt ? (d.lastLoginAt as Date).toISOString() : null,
    logCount: d.logs[0]?.n ?? 0,
    mustChangePassword: d.mustChangePassword === true,
  }))
}

/**
 * Gives the user a new temporary password, forces a change at next login and
 * signs out their current sessions. Returns the plain password once; only its hash is stored.
 */
export async function setTempPassword(userId: string): Promise<string | null> {
  if (!ObjectId.isValid(userId)) return null
  const tempPassword = generateTempPassword()
  const result = await (await getDb()).collection('users').updateOne(
    { _id: new ObjectId(userId) },
    {
      $set: { passwordHash: await hash(tempPassword, 12), mustChangePassword: true, updatedAt: new Date() },
      $inc: { sessionVersion: 1 },
    }
  )
  if (result.matchedCount === 0) return null
  await recordActivity(userId, 'password_reset_by_admin')
  return tempPassword
}
