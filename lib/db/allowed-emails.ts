import { ObjectId } from 'mongodb'
import { getDb } from '@/lib/mongodb'

const normalize = (email: string) => email.trim().toLowerCase()

async function collection() {
  return (await getDb()).collection('allowedEmails')
}

export async function isEmailAllowed(email: string): Promise<boolean> {
  return (await (await collection()).countDocuments({ email: normalize(email) }, { limit: 1 })) > 0
}

export async function addAllowedEmail(email: string, addedBy: string): Promise<'added' | 'exists'> {
  try {
    await (await collection()).insertOne({ email: normalize(email), addedAt: new Date(), addedBy: new ObjectId(addedBy) })
    return 'added'
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return 'exists'
    throw error
  }
}

export async function removeAllowedEmail(email: string): Promise<boolean> {
  return (await (await collection()).deleteOne({ email: normalize(email) })).deletedCount === 1
}

export async function listAllowedEmails(): Promise<Array<{ email: string; addedAt: string }>> {
  const docs = await (await collection()).find({}, { sort: { addedAt: -1 } }).toArray()
  return docs.map((d) => ({ email: d.email as string, addedAt: (d.addedAt as Date).toISOString() }))
}
